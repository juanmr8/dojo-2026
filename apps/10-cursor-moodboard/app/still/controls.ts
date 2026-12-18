/* Still's taste values. The lattice never moves and sits invisible;
   the pointer is the lens that reveals it. Comments say what the eye
   should feel. */

import type { Controls } from '@juan/tweakit';

export const CONTROLS = {
	/** Lattice pitch across, px; the pitch down is cellSize ÷ aspect. */
	cellSize: { value: 130, min: 60, max: 260, step: 2 },
	/** Tile size at full scale, × the cell. Above 1 the tiles under the
	    pointer pile up; they come apart as they shrink. */
	tileScale: { value: 2.3, min: 0.8, max: 3, step: 0.05 },
	/** Every tile's ratio, width ÷ height; photos are cover-cropped. */
	aspect: { value: 1.15, min: 0.5, max: 2, step: 0.05 },
	/** Lattice rotation, degrees. 45: a diamond; photos stay upright. */
	latticeAngle: { value: 45, min: 0, max: 90, step: 1 },
	/** Share of 2×2 blocks that are one big tile. */
	bigShare: { value: 0, min: 0, max: 1, step: 0.01 },

	/** Lens: full size inside the inner radius, shrinking to the outer,
	    gone past it, px. */
	lensInner: { value: 160, min: 0, max: 400, step: 2 },
	lensOuter: { value: 340, min: 80, max: 800, step: 2 },
	/** Shape of the shrink. Above 1: the rim is a scatter of specks. */
	falloffPower: { value: 1.8, min: 0.5, max: 5, step: 0.1 },
	/** Scale a tile keeps at the outer radius. */
	minScale: { value: 0.1, min: 0, max: 0.6, step: 0.01 },
	/** Share of the falloff over which tiles fade in at the rim. */
	edgeFade: { value: 0.2, min: 0, max: 1, step: 0.01 },
	/** Seconds the lens takes to catch the pointer. */
	lensLag: { value: 0.3, min: 0, max: 1.2, step: 0.01 },
	/** Seconds a tile takes to grow toward what the lens asks. */
	scaleUpDuration: { value: 0.14, min: 0.05, max: 1.5, step: 0.01 },
	/** Seconds a tile takes to shrink back to nothing once passed. */
	scaleDownDuration: { value: 0.4, min: 0.05, max: 1.5, step: 0.01 },
} satisfies Controls;
