// Your file. Every function here is a stage of the lesson, in order.
// The renderer (infinite-gallery.tsx) calls them every frame and draws
// whatever comes back. Nothing else in the piece needs touching.

import { CLUSTER, DESIGN_WIDTH, PIECES } from './gallery-data';

// Where I am standing in the tile, in design units.
export type Offset = { x: number; y: number };

// The offset plus the speed it is still moving at (design units per ms).
export type Pan = Offset & { vx: number; vy: number };

// One copy of one piece that touches the screen, in screen pixels.
export type Instance = {
	index: number; // which piece (position in PIECES)
	i: number; // which repeat, horizontally, relative to the real tile
	j: number; // which repeat, vertically
	left: number;
	top: number;
	w: number;
	h: number;
};

// STAGE 1 — scale
// How many pixels is one design unit on this screen?
export function clusterScale(width: number): number {
	return width / DESIGN_WIDTH; // TODO stage 1
}

// STAGE 1, then 3, then 5 — which copies of each piece touch the screen?
export function instances(
	width: number,
	height: number,
	offset: Offset
): Instance[] {
	const out: Instance[] = [];
	const scale = clusterScale(width);
	let k = 0;
	while (k < PIECES.length) {
		// { id: 1, x: 80, y: 120, w: 420, h: 300, color: '#e5484d' },
		const p = PIECES[k];
		out.push({
			index: k,
			i: 0,
			j: 0,
			left: (p.x - offset.x) * scale,
			top: (p.y - offset.y) * scale,
			w: p.w * scale,
			h: p.h * scale,
		});
		k++;
	}

	// TODO stage 1: the real tile only (i = 0, j = 0)
	// TODO stage 3: loop i and j over -1..1 and skip copies off screen
	// TODO stage 5: replace the loops with iMin/iMax solved directly

	return out;
}

// STAGE 2 — the drag moves the offset, never the pieces.
// dx, dy are in screen pixels; the offset is in design units.
export function dragBy(
	pan: Pan,
	dx: number,
	dy: number,
	dt: number,
	scale: number
): void {
	// TODO stage 2
	// TODO stage 6: remember the speed too
}

// STAGE 4 — fold any value back into one tile, like a clock.
export function wrapCoord(v: number, size: number): number {
	return v; // TODO stage 4
}

// STAGE 6 — glide after release. Return true while still moving.
export function stepPan(pan: Pan, dt: number): boolean {
	return false; // TODO stage 6
}
