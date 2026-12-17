/* The glyph grid — type's own lattice. Every cell is one monospaced
   glyph box: one advance of 'M' wide (measured at the device's pixel
   size, so the pitch is the one the font is rasterised at), one line
   tall. Cells sit edge to edge from the lattice origin, turned by
   latticeAngle, so the grid fills the canvas with no gap. Positions
   are kept in lattice space (unrotated): the pen is turned instead,
   which lets the solid tier snap its edges to device pixels. Cell
   picks are a hash of the integer coordinates, so the grid is
   infinite and stateless. */

import { blank, hash, type Point, type Tile } from '../_shared/lattice';

const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
/** Hash salt for a cell's seed (the photo lattice uses 0–6). */
const SEED_SALT = 3;

export type GridValues = {
	fontSize: number;
	lineHeight: number;
	latticeAngle: number;
};

/** One cell's box and the font that fills it, in CSS px. `ascent` is
    the cap height, for an optically centred uppercase baseline. */
export type GlyphBox = {
	/** Font size, CSS px. */
	size: number;
	font: string;
	width: number;
	height: number;
	ascent: number;
	cos: number;
	sin: number;
};

export const fontAt = (size: number) => `${size}px ${MONO}`;

/** Measure the glyph box with the font at device size, then bring it
    back to CSS px. Leaves the pen's font set to the CSS-px font. */
function measureGlyphBox(
	pen: CanvasRenderingContext2D,
	v: GridValues,
	ratio: number
): GlyphBox {
	const size = Math.max(1, v.fontSize);
	pen.font = fontAt(size * ratio);
	const m = pen.measureText('M');
	const font = fontAt(size);
	pen.font = font;
	const angle = (v.latticeAngle * Math.PI) / 180;
	return {
		size,
		font,
		width: Math.max(1, m.width / ratio),
		height: Math.max(1, size * v.lineHeight),
		ascent: m.actualBoundingBoxAscent / ratio,
		cos: Math.cos(angle),
		sin: Math.sin(angle),
	};
}

/** The glyph box for one pen, measured again only when the font, the
    line height, the angle or the device ratio moves: a measure parses
    two fonts, too dear for every frame. Sets the pen's font each
    frame (a canvas resize resets it). */
export function createGlyphBox(pen: CanvasRenderingContext2D) {
	let key = '';
	let box: GlyphBox | null = null;
	return (v: GridValues, ratio: number): GlyphBox => {
		const next = `${v.fontSize}|${v.lineHeight}|${v.latticeAngle}|${ratio}`;
		if (!box || next !== key) {
			key = next;
			box = measureGlyphBox(pen, v, ratio);
		}
		pen.font = box.font;
		return box;
	};
}

/** A cell: a tile plus its integer coordinates and this frame's mask
    value (set by the page). */
export type Cell = Tile & { col: number; row: number; mask: number };

const blankCell = (): Cell => ({ ...blank(), col: 0, row: 0, mask: 1 });

/** Cell ids by packed coordinates: the stack keys cells by string, and
    building thousands of strings a frame is the walk's biggest cost. */
const ids = new Map<number, string>();
/** Packing offset and stride: coordinates stay well inside ±2^15. */
const BIAS = 32_768;
const STRIDE = 65_536;

function idOf(col: number, row: number): string {
	const key = (col + BIAS) * STRIDE + row + BIAS;
	const known = ids.get(key);
	if (known) return known;
	const id = `${col},${row}`;
	ids.set(key, id);
	return id;
}

/** A canvas point in lattice space (the origin is the canvas's). */
export function toLattice(at: Point, box: GlyphBox): Point {
	return {
		x: at.x * box.cos + at.y * box.sin,
		y: -at.x * box.sin + at.y * box.cos,
	};
}

/** Every cell whose centre is within `reach` px of `at` (lattice
    space), written into `out` (a pool reused across frames); returns
    how many were written. The page sets target and alpha. */
export function collectCells(
	at: Point,
	reach: number,
	box: GlyphBox,
	out: Cell[]
): number {
	const { width, height } = box;
	const fromCol = Math.floor((at.x - reach) / width);
	const toCol = Math.floor((at.x + reach) / width);
	const fromRow = Math.floor((at.y - reach) / height);
	const toRow = Math.floor((at.y + reach) / height);
	const reach2 = reach * reach;
	let n = 0;

	for (let row = fromRow; row <= toRow; row++) {
		const y = (row + 0.5) * height;
		const dy = y - at.y;
		for (let col = fromCol; col <= toCol; col++) {
			const x = (col + 0.5) * width;
			const dx = x - at.x;
			if (dx * dx + dy * dy > reach2) continue;
			const tile = out[n] ?? blankCell();
			out[n] = tile;
			n += 1;
			tile.id = idOf(col, row);
			tile.col = col;
			tile.row = row;
			tile.x = x;
			tile.y = y;
			tile.width = width;
			tile.height = height;
			tile.seed = hash(col, row, SEED_SALT);
		}
	}
	return n;
}
