'use client';

/* ─────────────────────────────────────────────────────────────────────
   useStill — still (/still): the lattice is fixed and invisible; only
   the pointer reveals it. The pointer (smoothed by lensLag) is the
   drift page's lens without the drift: full size inside lensInner,
   falling to minScale at lensOuter, gone past it, each tile's scale
   eased (scaleUpDuration growing, scaleDownDuration shrinking) with
   alpha following it, stacked in birth order (_shared/stack.ts). Only
   blocks within lensOuter of the lens are visited. Before the pointer
   arrives, and after it leaves the window, nothing is lit: every tile
   shrinks back to nothing.
   ──────────────────────────────────────────────────────────────────── */

import { type TunerApi, type Values } from '@juan/tweakit';
import gsap from 'gsap';
import { type RefObject } from 'react';

import { beginFrame, drawTile, MAX_STEP, toLocal } from '../_shared/canvas';
import { collect, type Tile } from '../_shared/lattice';
import { blend, edgeAlpha, lensScale } from '../_shared/lens';
import { createStack } from '../_shared/stack';
import { type Field, useCanvasField } from '../_shared/use-canvas-field';
import { smoothedPointer } from '../_shared/use-smoothed-pointer';
import { type CONTROLS } from './controls';

type V = Values<typeof CONTROLS>;

/** The lattice never moves. */
const ORIGIN = { x: 0, y: 0 };

function start({ canvas, pen, surface, images, live }: Field<V>) {
	const pool: Tile[] = [];
	const stack = createStack();
	const lens = smoothedPointer({ x: 0, y: 0 }, () => live.current.lensLag);
	let lit = false;

	const tick = (_time: number, deltaMs: number) => {
		const v = live.current;
		const dt = Math.min(deltaMs / 1000, MAX_STEP);
		beginFrame(canvas, pen);
		const at = lens.smooth;
		const reach = Math.max(v.lensInner, v.lensOuter);
		const count = collect(ORIGIN, at, reach, v, pool);
		for (let n = 0; n < count; n++) {
			const tile = pool[n];
			if (!tile) continue;
			const distance = Math.hypot(tile.x - at.x, tile.y - at.y);
			tile.target = lit ? lensScale(distance, v) : 0;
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
		// First arrival: the lens starts under the pointer, not across the page.
		if (!lit) gsap.set(lens.smooth, at);
		lit = true;
		lens.follow(at);
	};
	const handlePointerLeave = () => {
		lit = false;
	};
	surface.addEventListener('pointermove', handlePointerMove);
	surface.addEventListener('pointerleave', handlePointerLeave);

	return () => {
		surface.removeEventListener('pointermove', handlePointerMove);
		surface.removeEventListener('pointerleave', handlePointerLeave);
		gsap.ticker.remove(tick);
	};
}

export function useStill(
	root: RefObject<HTMLElement | null>,
	values: V,
	register: TunerApi['register']
) {
	useCanvasField(root, values, register, start);
}
