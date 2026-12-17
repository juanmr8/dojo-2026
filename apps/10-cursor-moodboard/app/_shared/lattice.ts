/* The lattice — pure maths shared by every page: what sits in which
   cell. Cells are `cellSize` wide and `cellSize / aspect` tall, turned
   by `latticeAngle` about the lattice origin, grouped in 2×2 blocks;
   each block is one 2×2 tile or four 1×1s, so every tile has the same
   ratio and every photo is cover-cropped into it. Packing and photos
   are a hash of the block's integer coordinates, so the lattice is
   infinite and stateless: a slider never reshuffles it, and a block
   that drifts in is new because its coordinates are. */

import { PHOTOS } from './images';

export type Point = { x: number; y: number };

/** The lattice's share of a page's CONTROLS. */
export type LatticeValues = {
	cellSize: number;
	aspect: number;
	tileScale: number;
	latticeAngle: number;
	/** Share of 2×2 blocks that are one big tile; absent: none. */
	bigShare?: number;
};

/** One tile this frame: its cell id, its box at full scale (centre and
    size, upright), the scale its page asks for, the scale and alpha it
    is drawn at, its photo, and a stable 0–1 hash of its cell for pages
    that pick something else per tile. */
export type Tile = {
	id: string;
	x: number;
	y: number;
	width: number;
	height: number;
	target: number;
	scale: number;
	alpha: number;
	src: string;
	seed: number;
};

/** A tile inside a block: cell column, row and span (cells, square). */
type Slot = readonly [number, number, number];

/** A block is one 2×2 tile or four 1×1s: both keep the cell's ratio. */
const WHOLE: readonly Slot[] = [[0, 0, 2]];
const QUARTERS: readonly Slot[] = [
	[0, 0, 1],
	[1, 0, 1],
	[0, 1, 1],
	[1, 1, 1],
];

/** Step through the photo list between slots of one block (irrational-ish,
    so the slots land on different photos). */
const PHOTO_STEP = 0.381966;

/** A stable 0–1 value for integer inputs (a small integer hash). */
export function hash(a: number, b: number, c: number): number {
	let h =
		Math.imul(a | 0, 0x27d4eb2d) ^
		Math.imul(b | 0, 0x165667b1) ^
		Math.imul(c | 0, 0x9e3779b1);
	h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function photoAt(r: number): string {
	return PHOTOS[Math.floor(r * PHOTOS.length)]?.src ?? '';
}

/** An empty tile: a pool slot, or a tile a page places itself. */
export const blank = (): Tile => ({
	id: '',
	x: 0,
	y: 0,
	width: 0,
	height: 0,
	target: 0,
	scale: 0,
	alpha: 0,
	src: '',
	seed: 0,
});

/** Every tile of the blocks within `reach` px of `at` (plus a block),
    written into `out` (a pool reused across frames); returns how many
    were written. `origin` is the lattice's world origin. The page sets
    each tile's target, scale and alpha. */
export function collect(
	origin: Point,
	at: Point,
	reach: number,
	v: LatticeValues,
	out: Tile[]
): number {
	const cellW = Math.max(1, v.cellSize);
	const cellH = cellW / Math.max(0.01, v.aspect);
	const angle = (v.latticeAngle * Math.PI) / 180;
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	// `at` in lattice space (unrotated, px from the origin).
	const dx = at.x - origin.x;
	const dy = at.y - origin.y;
	const lu = dx * cos + dy * sin;
	const lv = -dx * sin + dy * cos;
	const span = reach + 2 * Math.max(cellW, cellH);
	const fromI = Math.floor((lu - span) / (2 * cellW));
	const toI = Math.floor((lu + span) / (2 * cellW));
	const fromJ = Math.floor((lv - span) / (2 * cellH));
	const toJ = Math.floor((lv + span) / (2 * cellH));
	let n = 0;

	for (let i = fromI; i <= toI; i++) {
		for (let j = fromJ; j <= toJ; j++) {
			const slots = hash(i, j, 0) < (v.bigShare ?? 0) ? WHOLE : QUARTERS;
			slots.forEach(([c, row, size], k) => {
				const u = (i * 2 + c + size / 2) * cellW;
				const s = (j * 2 + row + size / 2) * cellH;
				const tile = out[n] ?? blank();
				out[n] = tile;
				n += 1;
				tile.id = `${i},${j},${k}`;
				tile.x = origin.x + u * cos - s * sin;
				tile.y = origin.y + u * sin + s * cos;
				tile.width = size * cellW * v.tileScale;
				tile.height = size * cellH * v.tileScale;
				// One draw per block, stepped per slot, so a block never repeats a photo.
				tile.src = photoAt((hash(i, j, 2) + k * PHOTO_STEP) % 1);
				tile.seed = hash(i, j, 3 + k);
			});
		}
	}
	return n;
}
