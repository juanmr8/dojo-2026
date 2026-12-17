'use client';

/* ─────────────────────────────────────────────────────────────────────
   useTypeReveal — type (/type): a reveal, not a lens that scales. The
   grid is a monospace character grid (glyph-grid.ts): every cell one
   glyph box, edge to edge, fixed and invisible; nothing on it ever
   changes size. Per cell, every frame, a mask value
       m = lensT + noiseAmp × n
   where lensT is the cell's shaped distance to the pointer (smoothed by
   lensLag: 0 inside lensInner, 1 at lensOuter, beyond 1 past it) and n
   is value noise (_shared/noise.ts) over the cell's position, in
   advance widths on both axes, crawling in time. m picks the cell's
   tier (draw-type.ts); m ≥ 1 is nothing. The noise tears the edge and
   punches holes in the band. Each cell's opacity eases toward 1 while
   it has a tier and toward 0 once it has none (revealDuration,
   hideDuration), kept by the stack in place of a scale. Only cells the
   mask can reach are visited. Before the pointer arrives, and after it
   leaves the window, nothing is lit. Dark grain (grain.ts) goes over
   the finished frame.
   ──────────────────────────────────────────────────────────────────── */

import { type TunerApi, type Values } from '@juan/tweakit';
import gsap from 'gsap';
import { type RefObject } from 'react';

import { beginFrame, MAX_STEP, toLocal } from '../_shared/canvas';
import { blend } from '../_shared/lens';
import { createNoisePatch } from '../_shared/noise';
import { createStack } from '../_shared/stack';
import { type Field, useCanvasField } from '../_shared/use-canvas-field';
import { smoothedPointer } from '../_shared/use-smoothed-pointer';
import { type CONTROLS } from './controls';
import { drawCells } from './draw-type';
import {
	type Cell,
	collectCells,
	createGlyphBox,
	toLattice,
} from './glyph-grid';
import { createGrain } from './grain';

type V = Values<typeof CONTROLS>;

/** Opacity below which a fading cell is dropped. */
const GONE = 0.01;

/** The mask's radii, ordered, and how far out a cell can still be lit:
    lensT grows past 1 beyond the outer radius, and the noise can pull
    it back under 1 until (1 + noiseAmp) on the shaped scale. */
function maskReach(v: V) {
	const inner = Math.min(v.lensInner, v.lensOuter);
	const outer = Math.max(v.lensInner, v.lensOuter, inner + 1);
	const power = Math.max(0.01, v.falloffPower);
	const reach = inner + (outer - inner) * (1 + v.noiseAmp) ** (1 / power);
	return { inner, outer, power, reach };
}

function start({ canvas, pen, surface, live }: Field<V>) {
	const pool: Cell[] = [];
	const stack = createStack<Cell>();
	const noise = createNoisePatch();
	const glyphBox = createGlyphBox(pen);
	const grain = createGrain(pen);
	const lens = smoothedPointer({ x: 0, y: 0 }, () => live.current.lensLag);
	// The muted token, read back from the canvas's text colour (surface.tsx).
	const muted = getComputedStyle(canvas).color;
	let lit = false;

	const tick = (time: number, deltaMs: number) => {
		const v = live.current;
		const dt = Math.min(deltaMs / 1000, MAX_STEP);
		const ratio = window.devicePixelRatio || 1;
		const { width, height } = beginFrame(canvas, pen);
		const box = glyphBox(v, ratio);
		const at = toLattice(lens.smooth, box);
		const { inner, outer, power, reach } = maskReach(v);
		const count = collectCells(at, reach, box, pool);
		const pitch = box.width / Math.max(0.001, v.noiseScale);
		noise.cover(
			(at.x - reach) / pitch,
			(at.y - reach) / pitch,
			(at.x + reach) / pitch,
			(at.y + reach) / pitch,
			time * v.noiseSpeed
		);

		for (let n = 0; n < count; n++) {
			const tile = pool[n];
			if (!tile) continue;
			const distance = Math.hypot(tile.x - at.x, tile.y - at.y);
			const lensT = Math.max(0, (distance - inner) / (outer - inner)) ** power;
			const tear = noise.at(tile.x / pitch, tile.y / pitch);
			tile.mask = lensT + v.noiseAmp * tear;
			tile.target = lit && tile.mask < 1 ? 1 : 0;
			// The stack sets it again for the cells it keeps this frame.
			tile.alpha = 0;
		}
		stack.step(pool, count, {
			up: blend(dt, v.revealDuration),
			down: blend(dt, v.hideDuration),
			enter: tile => (tile.target > 0 ? 0 : null),
			leave: (tile, opacity) => tile.target <= 0 && opacity <= GONE,
			alpha: opacity => opacity,
		});
		// Lattice space: the pen turns, so block edges can snap to pixels.
		pen.setTransform(
			ratio * box.cos,
			ratio * box.sin,
			-ratio * box.sin,
			ratio * box.cos,
			0,
			0
		);
		drawCells(pen, pool, count, v, box, ratio, muted);
		pen.setTransform(ratio, 0, 0, ratio, 0, 0);
		grain.draw(width, height, v);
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

export function useTypeReveal(
	root: RefObject<HTMLElement | null>,
	values: V,
	register: TunerApi['register']
) {
	useCanvasField(root, values, register, start);
}
