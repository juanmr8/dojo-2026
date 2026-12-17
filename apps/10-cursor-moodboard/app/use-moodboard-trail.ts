'use client';

/* ─────────────────────────────────────────────────────────────────────
   useMoodboardTrail — drift (/): the photo lattice drifts along
   `direction` at the base speed plus the smoothed pointer speed, and
   the pointer is a lens that grows the tiles near it. Each tile's drawn
   scale eases toward what the lens asks (scaleUpDuration growing,
   scaleDownDuration shrinking) and tiles stack in birth order, newest
   on top (_shared/stack.ts).

   The lens sits at the viewport centre until the pointer first moves.
   The registered timeline is a demo for the Tuner: the lens sweeps the
   page from left to right at mid-height, so Play and the scrub bar show
   the falloff without a hand on the mouse. Moving the pointer takes the
   lens back.
   ──────────────────────────────────────────────────────────────────── */

import { fromGsap, type TunerApi, type Values } from '@juan/tweakit';
import gsap from 'gsap';
import { type RefObject } from 'react';

import { beginFrame, drawTile, MAX_STEP, toLocal } from './_shared/canvas';
import { collect, type Point, type Tile } from './_shared/lattice';
import { blend, edgeAlpha, lensScale } from './_shared/lens';
import { createStack } from './_shared/stack';
import { type Field, useCanvasField } from './_shared/use-canvas-field';
import { smoothedPointer } from './_shared/use-smoothed-pointer';
import { type CONTROLS } from './controls';

type V = Values<typeof CONTROLS>;

/** The demo sweep: length in seconds, ease, and how far outside the
    viewport it starts and ends, as a share of the width. */
const DEMO_DURATION = 3;
const DEMO_EASE = 'power1.inOut';
const DEMO_OVERSHOOT = 0.1;

function start({ canvas, pen, surface, images, live, register }: Field<V>) {
	const pool: Tile[] = [];
	const stack = createStack();
	const origin = { x: 0, y: 0 };
	const centre = { x: canvas.offsetWidth / 2, y: canvas.offsetHeight / 2 };
	const lens = smoothedPointer(centre, () => live.current.lensLag);
	const sweep = { x: 0, y: 0 };
	/** Who steers the lens: nobody yet (centre), the pointer, or the demo. */
	let driver: 'centre' | 'pointer' | 'demo' = 'centre';
	let last: Point | null = null;
	let travelled = 0;
	let boost = 0;

	const lensAt = (width: number, height: number): Point => {
		if (driver === 'pointer') return lens.smooth;
		if (driver === 'demo') return sweep;
		return { x: width / 2, y: height / 2 };
	};

	const tick = (_time: number, deltaMs: number) => {
		const v = live.current;
		const dt = Math.min(deltaMs / 1000, MAX_STEP);

		// Pointer speed this frame, eased into the boost both ways.
		const pointerSpeed = dt > 0 ? travelled / dt : 0;
		travelled = 0;
		boost += (pointerSpeed * v.speedGain - boost) * blend(dt, v.speedDecay);
		const step = (v.baseSpeed + boost) * dt;
		const angle = (v.direction * Math.PI) / 180;
		// Screen y points down: "above horizontal" is a negative y.
		origin.x += Math.cos(angle) * step;
		origin.y -= Math.sin(angle) * step;

		const { width, height } = beginFrame(canvas, pen);
		const at = lensAt(width, height);
		const reach = Math.max(v.lensInner, v.lensOuter);
		const count = collect(origin, at, reach, v, pool);
		for (let n = 0; n < count; n++) {
			const tile = pool[n];
			if (tile)
				tile.target = lensScale(Math.hypot(tile.x - at.x, tile.y - at.y), v);
		}
		stack.step(pool, count, {
			up: blend(dt, v.scaleUpDuration),
			down: blend(dt, v.scaleDownDuration),
			enter: tile => (tile.target > 0 ? v.minScale : null),
			leave: (tile, scale) => tile.target <= 0 && scale <= v.minScale,
			alpha: scale => edgeAlpha(scale, v),
		});
		stack.each(tile => drawTile(pen, images, tile));
	};
	gsap.ticker.add(tick);

	const handlePointerMove = (e: PointerEvent) => {
		const at = toLocal(canvas, e);
		if (last) travelled += Math.hypot(at.x - last.x, at.y - last.y);
		last = at;
		driver = 'pointer';
		lens.follow(at);
	};
	surface.addEventListener('pointermove', handlePointerMove);

	// The demo: the lens sweeps the page left to right at mid-height.
	const width = canvas.offsetWidth;
	const height = canvas.offsetHeight;
	const demo = gsap.timeline({ paused: true });
	demo.fromTo(
		sweep,
		{ x: -width * DEMO_OVERSHOOT, y: height / 2 },
		{
			x: width * (1 + DEMO_OVERSHOOT),
			y: height / 2,
			duration: DEMO_DURATION,
			ease: DEMO_EASE,
			immediateRender: false,
			onUpdate: () => {
				driver = 'demo';
			},
		}
	);
	register(fromGsap(demo));

	return () => {
		surface.removeEventListener('pointermove', handlePointerMove);
		gsap.ticker.remove(tick);
	};
}

export function useMoodboardTrail(
	root: RefObject<HTMLElement | null>,
	values: V,
	register: TunerApi['register']
) {
	useCanvasField(root, values, register, start);
}
