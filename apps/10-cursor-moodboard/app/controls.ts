/* The piece's taste values, exposed to the Tuner. A lattice of photos
   drifts as one body from bottom-left to top-right; the cursor is a lens
   that grows the tiles near it, each around its own cell, and hides the
   rest. Move the pointer over the page to judge them; Play in the Tuner
   sweeps the lens across the page so the falloff can be scrubbed.
   Comments say what the eye should feel. */

import type { Controls } from '@juan/tweakit';

export const CONTROLS = {
	/** Every tile's ratio, width ÷ height; photos are cover-cropped into
	    it. 0.8: a portrait board; 1: squares; 1.5: a contact sheet. */
	aspect: { value: 1.15, min: 0.5, max: 2, step: 0.05 },
	/** Lattice pitch across, px; the pitch down is cellSize ÷ aspect, so
	    cell and tile keep the same ratio. */
	cellSize: { value: 130, min: 60, max: 260, step: 2 },
	/** Tile size at full scale, as a multiple of the cell. Above 1 the
	    tiles under the cursor spill past their cells and pile up; as the
	    lens shrinks them they come apart onto the lattice. */
	tileScale: { value: 1.85, min: 0.8, max: 3, step: 0.05 },
	/** Lattice rotation, degrees. 0: rows and columns; 45: a diamond.
	    Only positions turn; the photos stay upright. */
	latticeAngle: { value: 45, min: 0, max: 90, step: 1 },
	/** Share of 2×2 blocks that are one big tile; the rest are four
	    small ones. High: a few anchors; low: a mosaic. */
	bigShare: { value: 0, min: 0, max: 1, step: 0.01 },

	/** Direction of travel, degrees above horizontal. 0: a conveyor to
	    the right; 30: a rising drift; 90: straight up. */
	direction: { value: 30, min: 0, max: 90, step: 1 },

	/** Drift with the pointer still, px/s. Low enough to idle, high
	    enough that the board never looks frozen. */
	baseSpeed: { value: 100, min: 0, max: 600, step: 1 },
	/** Share of the pointer's speed added to the drift. A swipe should
	    make the stream rush, not teleport. */
	speedGain: { value: 0, min: 0, max: 3, step: 0.01 },
	/** Seconds the added speed takes to build and to die away. Low: the
	    stream snaps to the hand; high: it coasts. */
	speedDecay: { value: 0.23, min: 0.05, max: 2, step: 0.01 },

	/** Lens: tiles whose centre is within the inner radius are full
	    size; they shrink to the outer radius and vanish past it, px. */
	lensInner: { value: 182, min: 0, max: 400, step: 2 },
	lensOuter: { value: 310, min: 80, max: 800, step: 2 },
	/** Shape of the shrink. 1: linear; above 1: two or three cells out
	    a tile is already small, the rim a scatter of specks. */
	falloffPower: { value: 1.8, min: 0.5, max: 5, step: 0.1 },
	/** Scale a tile keeps at the outer radius. Near 0: specks; higher:
	    the rim is a hard ring of small photos. */
	minScale: { value: 0.11, min: 0, max: 0.6, step: 0.01 },
	/** Share of the falloff, from the rim inward, over which tiles fade
	    in. 0: they appear at the rim; 0.3: they arrive softly. */
	edgeFade: { value: 0, min: 0, max: 1, step: 0.01 },
	/** Seconds the lens takes to catch the pointer. The big zone should
	    glide behind the hand, never stick to it. */
	lensLag: { value: 0.59, min: 0, max: 1.2, step: 0.01 },
	/** Seconds a tile takes to grow toward the size the lens asks for.
	    The lens glides; this is how the photos answer it: a swell, not
	    a snap. */
	scaleUpDuration: { value: 0.13, min: 0.05, max: 1.5, step: 0.01 },
	/** Seconds a tile takes to shrink back. A little quicker than the
	    growth, so the trail clears behind the hand. */
	scaleDownDuration: { value: 0.3, min: 0.05, max: 1.5, step: 0.01 },
} satisfies Controls;
