/* The typographic cell: what a cell shows at a mask depth. Four tiers
   from the lens centre out: a white block (a black letter, or empty),
   a letter tier mostly grey with scattered white letters (brightShare),
   a grey letter, a ghost cell. The tier is read from
   the noisy mask value each frame, so tier changes are instant; the
   cell's eased opacity (tile.alpha) is what fades it in and out.

   Cells never overlap, so the frame is drawn tier by tier over the
   cells in row order, pass by pass (ghost blocks, white blocks, black
   letters, white letters, grey letters), and neighbours in a row that
   belong to a pass and share an opacity go down as one run: one
   fillRect for a stretch of blocks, one fillText for a stretch of
   letters. The font is monospaced and the cell is its advance, so a
   run's string lands one letter per cell exactly as a terminal sets it
   (an empty white cell is a space, and so is a letter-tier cell that
   another letter pass draws: the white and grey letters of a row
   interleave without splitting each other's runs). Five colour changes
   a frame and a few hundred calls, not thousands.
   Blocks cover the whole glyph box with their edges rounded to device
   pixels, so neighbours share an edge exactly: no seam, no overlap,
   one white mass. */

import { FRAGMENTS } from './fragments';
import { type Cell, type GlyphBox } from './glyph-grid';

/** Paper and ink of the solid tier: Tailwind's white and black. */
const PAPER = '#fff';
const INK = '#000';
/** Spread a cell's seed into an independent letter pick (a large odd
    multiplier: the fractional part of seed × it is well mixed). */
const PICK_LETTER = 977;
/** A second, independent spread of the seed: whether a letter-tier
    cell is white or grey. Independent of textShare's split, so the
    two sliders never move each other's cells. */
const PICK_BRIGHT = 7919;
/** Mask value just under the rim: a cell fading out past it is drawn
    in the outermost tier it had. */
const RIM = 0.999;

type Tier = 'ghost' | 'muted' | 'solid' | 'text';

export type TypeValues = {
	brightShare: number;
	ghostAlpha: number;
	mutedLevel: number;
	mutedUntil: number;
	solidUntil: number;
	textShare: number;
	textUntil: number;
};

/** Every fragment's letters, spaces out, uppercase, one per entry. */
const LETTERS: readonly string[] = Array.from(
	FRAGMENTS.join('').replaceAll(/\s/g, '').toUpperCase()
);

function tierAt(m: number, v: TypeValues): Tier {
	const at = Math.min(m, RIM);
	if (at < v.solidUntil) return 'solid';
	if (at < v.textUntil) return 'text';
	if (at < v.mutedUntil) return 'muted';
	return 'ghost';
}

/** A cell's letter, picked by its own spread of the seed so no share
    slider reshuffles it. */
function letterOf(cell: Cell): string {
	const pick = Math.floor(((cell.seed * PICK_LETTER) % 1) * LETTERS.length);
	return LETTERS[pick] ?? ' ';
}

/** The muted letters' colour: an opaque grey at `level` (0 black, 1
    white). Opaque on purpose: a translucent thin glyph under the grain
    reads as nothing. */
const greyOf = (level: number) => {
	const l = Math.round(level * 255);
	return `rgb(${l} ${l} ${l})`;
};

/** In the letter tier, the few cells drawn white; the rest are grey. */
const isBright = (cell: Cell, v: TypeValues) =>
	(cell.seed * PICK_BRIGHT) % 1 < v.brightShare;

/** One draw pass: which tiers its runs walk through, and a cell's
    letter in it (a space where the cell is in the run but shows
    nothing in this pass). Absent `letter`: a pass of blocks. */
type Pass = {
	tiers: readonly Tier[];
	letter?: (cell: Cell, tier: Tier) => string;
};

/** Opacity in 32 steps: cells in the same step share a run. A fade
    moves more than a step a frame, so the stepping never shows, and
    a band in motion goes down in a fraction of the calls. */
const OPACITY_STEPS = 32;
const quantise = (alpha: number) =>
	Math.round(alpha * OPACITY_STEPS) / OPACITY_STEPS;

/** A stretch of one row's cells in one tier at one opacity. */
type Run = { row: number; from: number; to: number; alpha: number };

/** Walk the cells in row order and hand each maximal run of the
    pass's tiers to `emit`, with its letters ('' for blocks). */
function eachRun(
	cells: readonly Cell[],
	count: number,
	pass: Pass,
	v: TypeValues,
	emit: (run: Run, text: string) => void
) {
	const run: Run = { row: 0, from: 0, to: -1, alpha: 0 };
	let text = '';
	for (let n = 0; n < count; n++) {
		const cell = cells[n];
		if (!cell || cell.alpha <= 0) continue;
		const tier = tierAt(cell.mask, v);
		if (!pass.tiers.includes(tier)) continue;
		const alpha = quantise(cell.alpha);
		const joins =
			cell.row === run.row && cell.col === run.to + 1 && alpha === run.alpha;
		if (!joins) {
			if (run.to >= run.from) emit(run, text);
			run.row = cell.row;
			run.from = cell.col;
			run.alpha = alpha;
			text = '';
		}
		run.to = cell.col;
		if (pass.letter) text += pass.letter(cell, tier);
	}
	if (run.to >= run.from) emit(run, text);
}

/** Draw the first `count` cells of `cells` (row-major, as the grid
    collects them; a cell not shown this frame has alpha 0). `muted` is
    the page's muted grey; `ratio` the device pixel ratio the pen is
    scaled by. The pen is in lattice space with the box's font set. */
export function drawCells(
	pen: CanvasRenderingContext2D,
	cells: readonly Cell[],
	count: number,
	v: TypeValues,
	box: GlyphBox,
	ratio: number,
	muted: string
) {
	const snap = (p: number) => Math.round(p * ratio) / ratio;
	const xAt = (col: number) => snap(col * box.width);
	const yAt = (row: number) => snap(row * box.height);

	const blocks = (tier: Tier, colour: string, strength: number) => {
		pen.fillStyle = colour;
		eachRun(cells, count, { tiers: [tier] }, v, ({ row, from, to, alpha }) => {
			const left = xAt(from);
			const top = yAt(row);
			pen.globalAlpha = strength * alpha;
			pen.fillRect(left, top, xAt(to + 1) - left, yAt(row + 1) - top);
		});
	};

	// Baseline: the box's centre, dropped by half a capital.
	const lift = box.ascent / 2;
	const letters = (pass: Pass, colour: string, strength: number) => {
		pen.fillStyle = colour;
		eachRun(cells, count, pass, v, ({ row, from, alpha }, text) => {
			if (!text.trim()) return;
			pen.globalAlpha = strength * alpha;
			pen.fillText(text, from * box.width, (row + 0.5) * box.height + lift);
		});
	};

	const shown = (yes: boolean, cell: Cell) => (yes ? letterOf(cell) : ' ');
	pen.textAlign = 'left';
	pen.textBaseline = 'alphabetic';
	blocks('ghost', muted, v.ghostAlpha);
	blocks('solid', PAPER, 1);
	letters(
		{ tiers: ['solid'], letter: cell => shown(cell.seed < v.textShare, cell) },
		INK,
		1
	);
	letters(
		{ tiers: ['text'], letter: cell => shown(isBright(cell, v), cell) },
		PAPER,
		1
	);
	letters(
		{
			tiers: ['text', 'muted'],
			letter: (cell, tier) =>
				shown(tier === 'muted' || !isBright(cell, v), cell),
		},
		greyOf(v.mutedLevel),
		1
	);
	pen.globalAlpha = 1;
}
