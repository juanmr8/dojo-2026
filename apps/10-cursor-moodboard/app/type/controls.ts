/* Type's taste values. A monospace character grid, every cell one
   glyph box, edge to edge, revealed by the pointer through a noisy
   mask: under it a torn band of white blocks that merge into one mass,
   some carrying a black letter, thinning into letters white and
   grey, then grey letters only, dark cells barely off the page, with holes punched through
   and stray cells flung past the edge. Dark grain over everything.
   Comments say what the eye should feel. */

import type { Controls } from '@juan/tweakit';

export const CONTROLS = {
	/** Glyph size, px. Sets the cell: one advance wide, one line tall.
	    Small: a dense terminal of letters, texture before words. */
	fontSize: { value: 9, min: 5, max: 20, step: 0.5 },
	/** Line height, × the font size: the cell's height. 1: rows touch
	    the caps; higher, the rows breathe. */
	lineHeight: { value: 1.25, min: 0.9, max: 2, step: 0.05 },
	/** Lattice rotation, degrees. 0: an orthogonal grid. */
	latticeAngle: { value: 0, min: 0, max: 90, step: 1 },

	/** Lens: fully revealed inside the inner radius, the tiers thinning
	    out to the outer, px. */
	lensInner: { value: 6, min: 0, max: 400, step: 2 },
	lensOuter: { value: 258, min: 80, max: 900, step: 2 },
	/** Shape of the thinning. Above 1: the dense core holds longer. */
	falloffPower: { value: 2, min: 0.5, max: 5, step: 0.1 },
	/** Seconds the lens takes to catch the pointer. */
	lensLag: { value: 0.91, min: 0, max: 1.2, step: 0.01 },

	/** Grain of the mask's noise, per advance width (the noise is
	    isotropic: the same px pitch down as across). Low: broad
	    continents of breakage; high: a salt-and-pepper edge. */
	noiseScale: { value: 0.16, min: 0.02, max: 1, step: 0.01 },
	/** How hard the noise pushes cells across tiers. 0: clean rings;
	    high: the structure shatters. */
	noiseAmp: { value: 0.45, min: 0, max: 1, step: 0.01 },
	/** How fast the breakage crawls with the pointer still. */
	noiseSpeed: { value: 0.9, min: 0, max: 2, step: 0.01 },

	/** Seconds a cell takes to fade in once it has a tier. */
	revealDuration: { value: 0.18, min: 0.02, max: 1.5, step: 0.01 },
	/** Seconds a cell takes to fade out once it has none. Longer than the
	    reveal: the band leaves a wake. */
	hideDuration: { value: 0.5, min: 0.02, max: 2, step: 0.01 },

	/** Tiers, as a share of the way from the lens centre (0) to the
	    outer radius (1), noise included: white blocks up to here… */
	solidUntil: { value: 0.24, min: 0, max: 1, step: 0.01 },
	/** …then letters with no block, white and grey mixed… */
	textUntil: { value: 0.36, min: 0, max: 1, step: 0.01 },
	/** …then grey letters; past this, ghost cells to the rim. */
	mutedUntil: { value: 0.47, min: 0, max: 1, step: 0.01 },
	/** Share of the letter tier drawn white; the rest are grey. Just
	    over half: the white mass frays into bright letters before it
	    greys out. */
	brightShare: { value: 0.55, min: 0, max: 1, step: 0.01 },
	/** Grey level of the muted letters, 0 black to 1 white, drawn
	    opaque: thin glyphs under grain vanish when translucent. */
	mutedLevel: { value: 0.5, min: 0.05, max: 0.95, step: 0.01 },
	/** Ghost cell's strength over the page. 0: nothing outside the muted
	    ring. At 1:1 even 0.08 reads as a blocky grey halo. */
	ghostAlpha: { value: 0, min: 0, max: 0.4, step: 0.01 },

	/** Share of white blocks that carry a black letter; the rest are
	    plain white, the mass the letters sit in. */
	textShare: { value: 0.22, min: 0, max: 1, step: 0.01 },

	/** Strength of the dark grain over the whole frame: it speckles the
	    white mass and never lifts the black. */
	grainAlpha: { value: 0.38, min: 0, max: 0.6, step: 0.01 },
	/** Size of one grain, px. */
	grainSize: { value: 1, min: 1, max: 4, step: 1 },
} satisfies Controls;
