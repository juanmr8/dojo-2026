/* Burst's taste values. No lattice: photos are born where the pointer
   is and fly off on one heading, each a little off it; their size is
   measured against the pointer every frame, so the hand is a lamp the
   stream passes under, not a hose dragging it. Comments say what the
   eye should feel. */

import type { Controls } from '@juan/tweakit';

export const CONTROLS = {
	/** Every tile's ratio, width ÷ height; photos are cover-cropped. */
	aspect: { value: 1.15, min: 0.5, max: 2, step: 0.05 },
	/** Tile width at scale 1, px, before tileScale. */
	cellSize: { value: 98, min: 60, max: 260, step: 2 },
	/** Tile size near the pointer, × cellSize. */
	tileScale: { value: 2.35, min: 0.5, max: 3, step: 0.05 },

	/** Heading of the stream, degrees: 0 right, 90 up, 180 left, 270
	    down. One wind for every tile. */
	direction: { value: 332, min: 0, max: 360, step: 1 },
	/** Width of the fan around the heading, degrees; each tile takes a
	    fixed angle inside it. 0: a single file; wide: a spray. */
	spread: { value: 164, min: 0, max: 180, step: 1 },
	/** Speed with the pointer still, px/s. */
	baseSpeed: { value: 222, min: 0, max: 600, step: 1 },
	/** Share of the pointer's speed added to the flow. A swipe should
	    make the stream gush, not jump. */
	speedGain: { value: 0, min: 0, max: 3, step: 0.01 },
	/** Seconds the added speed takes to build and to die away. */
	speedDecay: { value: 0.24, min: 0.05, max: 2, step: 0.01 },
	/** Tiles born per second. Low: a slow trail; high: a fountain. */
	spawnRate: { value: 28, min: 0.5, max: 30, step: 0.5 },

	/** Within this distance of the pointer a tile is at full size, px. */
	peakRadius: { value: 40, min: 40, max: 800, step: 2 },
	/** Distance at which a tile has shrunk to nothing, px. Past it, once
	    shrunk, it is gone for good. */
	endRadius: { value: 248, min: 100, max: 1600, step: 2 },
	/** Shape of the shrink. Above 1: tiles hold their size longer, then
	    drop near the rim. */
	falloffPower: { value: 0.5, min: 0.5, max: 5, step: 0.1 },
	/** Seconds the measuring point takes to catch the pointer. */
	lensLag: { value: 0.41, min: 0, max: 1.2, step: 0.01 },
	/** Seconds a tile takes to grow toward the size it is measured at. */
	scaleUpDuration: { value: 0.2, min: 0.05, max: 1.5, step: 0.01 },
	/** Seconds a tile takes to shrink: a pointer that jumps away leaves
	    the stream deflating, not vanishing. */
	scaleDownDuration: { value: 0.35, min: 0.05, max: 1.5, step: 0.01 },
	/** Most tiles alive at once; past it the oldest go first. */
	maxTiles: { value: 350, min: 20, max: 400, step: 1 },
} satisfies Controls;
