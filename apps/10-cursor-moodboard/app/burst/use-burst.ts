'use client';

/* ─────────────────────────────────────────────────────────────────────
   useBurst — burst (/burst): spawn and measure. While the pointer is in
   the window, every 1/spawnRate s a tile is born at the smoothed
   pointer (lensLag), in canvas space, with the next photo in the set.
   It flies in a straight line on a heading fixed at birth: `direction`
   plus a jitter of ±spread/2 hashed from its birth index, at baseSpeed
   plus the pointer's eased speed (speedGain, speedDecay; drift's
   semantics). Nothing ties it to the pointer after birth: each frame
   its size is measured from its distance to the smoothed pointer (full
   within peakRadius, falling with falloffPower to nothing at
   endRadius) and eased through the stack (scaleUpDuration growing,
   scaleDownDuration shrinking). A tile dies once it has shrunk away
   beyond endRadius, when it leaves the canvas, or when maxTiles is
   passed (oldest first); it never comes back. Newest on top.
   ──────────────────────────────────────────────────────────────────── */

import { type TunerApi, type Values } from '@juan/tweakit';
import gsap from 'gsap';
import { type RefObject } from 'react';

import { beginFrame, drawTile, MAX_STEP, toLocal } from '../_shared/canvas';
import { PHOTOS } from '../_shared/images';
import { blank, hash, type Point, type Tile } from '../_shared/lattice';
import { blend, falloff } from '../_shared/lens';
import { createStack } from '../_shared/stack';
import { type Field, useCanvasField } from '../_shared/use-canvas-field';
import { smoothedPointer } from '../_shared/use-smoothed-pointer';
import { type CONTROLS } from './controls';

type V = Values<typeof CONTROLS>;

/** One flying tile: its heading (radians, fixed at birth) and the tile
    drawn for it, whose x and y are its canvas position. */
type Spark = { heading: number; tile: Tile };

/** Eased scale below which a tile counts as shrunk away. */
const GONE = 0.01;
/** Third hash input for the heading jitter, apart from the lattice's. */
const JITTER_SALT = 7;

/** Scale asked of a tile `distance` px from the pointer: 1 within the
    peak radius, falling to 0 at the end radius, 0 past it. */
function measure(distance: number, v: V): number {
	const peak = Math.max(0, v.peakRadius);
	const end = Math.max(peak + 1, v.endRadius);
	if (distance >= end) return 0;
	return falloff(distance, peak, end, v.falloffPower);
}

/** Whether a box centred at (x, y) is wholly outside the canvas. */
const offCanvas = (tile: Tile, width: number, height: number) =>
	tile.x + tile.width / 2 < 0 ||
	tile.y + tile.height / 2 < 0 ||
	tile.x - tile.width / 2 > width ||
	tile.y - tile.height / 2 > height;

function start({ canvas, pen, surface, images, live }: Field<V>) {
	const sparks: Spark[] = [];
	const pool: Tile[] = [];
	const stack = createStack();
	const lens = smoothedPointer({ x: 0, y: 0 }, () => live.current.lensLag);
	let lit = false;
	let born = 0;
	let due = 0;
	let last: null | Point = null;
	let travelled = 0;
	let boost = 0;

	const spawn = (v: V, at: Point) => {
		const tile = blank();
		tile.id = `b${born}`;
		tile.x = at.x;
		tile.y = at.y;
		tile.src = PHOTOS[born % PHOTOS.length]?.src ?? '';
		const jitter = (hash(born, 0, JITTER_SALT) - 0.5) * v.spread;
		sparks.push({ heading: ((v.direction + jitter) * Math.PI) / 180, tile });
		born += 1;
	};

	const tick = (_time: number, deltaMs: number) => {
		const v = live.current;
		const dt = Math.min(deltaMs / 1000, MAX_STEP);
		const { width, height } = beginFrame(canvas, pen);
		const at = lens.smooth;

		// Pointer speed this frame, eased into the boost both ways.
		const pointerSpeed = dt > 0 ? travelled / dt : 0;
		travelled = 0;
		boost += (pointerSpeed * v.speedGain - boost) * blend(dt, v.speedDecay);
		const step = (v.baseSpeed + boost) * dt;

		// No pointer, no births; the debt does not pile up meanwhile.
		due = lit ? due + dt * v.spawnRate : 0;
		for (; due >= 1; due -= 1) spawn(v, at);
		if (sparks.length > v.maxTiles)
			sparks.splice(0, sparks.length - v.maxTiles);

		const tileW = v.cellSize * v.tileScale;
		const tileH = tileW / Math.max(0.01, v.aspect);
		pool.length = 0;
		for (const { heading, tile } of sparks) {
			// Screen y points down: a heading above horizontal is a negative y.
			tile.x += Math.cos(heading) * step;
			tile.y -= Math.sin(heading) * step;
			tile.width = tileW;
			tile.height = tileH;
			tile.target = measure(Math.hypot(tile.x - at.x, tile.y - at.y), v);
			pool.push(tile);
		}
		stack.step(pool, pool.length, {
			up: blend(dt, v.scaleUpDuration),
			down: blend(dt, v.scaleDownDuration),
			// Born at nothing, it grows to what it is measured at.
			enter: () => 0,
			// Death is decided below, on the sparks, so it is final.
			leave: () => false,
			alpha: scale => (scale > 0 ? 1 : 0),
		});

		const end = Math.max(v.peakRadius + 1, v.endRadius);
		const alive = sparks.filter(({ tile }) => {
			if (offCanvas(tile, width, height)) return false;
			const far = Math.hypot(tile.x - at.x, tile.y - at.y) > end;
			return !(far && tile.scale <= GONE);
		});
		sparks.splice(0, sparks.length, ...alive);

		// Birth order, so the newest is drawn on top.
		for (const { tile } of sparks) drawTile(pen, images, tile);
	};
	gsap.ticker.add(tick);

	const handlePointerMove = (e: PointerEvent) => {
		const at = toLocal(canvas, e);
		if (last) travelled += Math.hypot(at.x - last.x, at.y - last.y);
		last = at;
		// First arrival: the measuring point starts under the pointer.
		if (!lit) gsap.set(lens.smooth, at);
		lit = true;
		lens.follow(at);
	};
	const handlePointerLeave = () => {
		lit = false;
		last = null;
	};
	surface.addEventListener('pointermove', handlePointerMove);
	surface.addEventListener('pointerleave', handlePointerLeave);

	return () => {
		surface.removeEventListener('pointermove', handlePointerMove);
		surface.removeEventListener('pointerleave', handlePointerLeave);
		gsap.ticker.remove(tick);
	};
}

export function useBurst(
	root: RefObject<HTMLElement | null>,
	values: V,
	register: TunerApi['register']
) {
	useCanvasField(root, values, register, start);
}
