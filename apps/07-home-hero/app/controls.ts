/* The piece's taste values, exposed to the Tuner (load mode). One
   timeline plays the whole entrance; every `…At` is where its group
   starts on it, in seconds from zero, so groups overlap by moving these.
   The order tells the layout: the frame is drawn (rules), the work is
   shown (strip), the reading is set (caption), the claim lands
   (headline). Comments say what the eye should feel. */

import type { Controls } from '@juan/tweakit';

export const CONTROLS = {
	/** The breath before anything moves. 0 = the page starts drawing on
	    the first frame; past ~0.4 the blank page reads as a stall. */
	startDelay: { value: 0.1, min: 0, max: 1, step: 0.01 },
	/** Ease power for everything but the headline (power family, .out).
	    1 is even, almost mechanical; 4 arrives fast and settles long. */
	easePower: { value: 3, min: 1, max: 4, step: 1 },

	/** The inset rule under the nav draws left to right: the page's top
	    edge being ruled. Long enough to be seen as drawn, not wiped. */
	ruleDuration: { value: 1.1, min: 0.2, max: 2.5, step: 0.05 },
	/** Where the full-bleed rule above the headline starts drawing. */
	bleedRuleAt: { value: 0.35, min: 0, max: 2, step: 0.01 },

	/** Nav items rise into place after the rule starts: logo, links,
	    contact. Small distance; the nav should arrive, not travel. */
	navAt: { value: 0.15, min: 0, max: 2, step: 0.01 },
	navDuration: { value: 0.6, min: 0.1, max: 1.5, step: 0.05 },
	navStagger: { value: 0.05, min: 0, max: 0.2, step: 0.005 },
	navY: { value: 10, min: 0, max: 40, step: 1 },

	/** The featured image opens out of its frame (a clip from one edge)
	    while the picture inside settles from a slight zoom. It is the one
	    image in colour, so it comes first and alone. */
	featureAt: { value: 0.3, min: 0, max: 2, step: 0.01 },
	featureDuration: { value: 1.2, min: 0.2, max: 2.5, step: 0.05 },
	/** Zoom the picture starts at inside its frame. 1 = no zoom. */
	featureScale: { value: 1.15, min: 1, max: 1.5, step: 0.01 },
	/** On: the frame opens from the top edge down. Off: from the bottom up. */
	featureFromTop: false,

	/** The dimmed neighbours fade up to their ghost level around the
	    featured image: context, never competition. */
	stripAt: { value: 0.75, min: 0, max: 2.5, step: 0.01 },
	stripDuration: { value: 0.9, min: 0.1, max: 2, step: 0.05 },
	/** Seconds between neighbours. The control that moves most. */
	stripStagger: { value: 0.07, min: 0, max: 0.3, step: 0.005 },
	/** How far a neighbour rises as it fades in, px. */
	stripY: { value: 16, min: 0, max: 60, step: 1 },
	/** On: neighbours ripple out from the featured image. Off: left to right. */
	stripCentreOut: true,
	/** Off: the neighbours are simply there; only the feature plays. */
	stripPlays: true,

	/** The caption column (lede, project, areas, scroll) reads in. */
	captionAt: { value: 0.7, min: 0, max: 2.5, step: 0.01 },
	captionDuration: { value: 0.7, min: 0.1, max: 1.5, step: 0.05 },
	captionStagger: { value: 0.06, min: 0, max: 0.2, step: 0.005 },
	captionY: { value: 12, min: 0, max: 40, step: 1 },

	/** The headline: each line rises out of its own mask (typesplit's
	    MaskIn). The last word should land under ~1.6 s from zero. */
	headlineAt: { value: 0.55, min: 0, max: 2.5, step: 0.01 },
	headlineDuration: { value: 1.1, min: 0.2, max: 2.5, step: 0.05 },
	headlineStagger: { value: 0.09, min: 0, max: 0.3, step: 0.005 },
	/** Where a line starts, in % of its height below its place. The
	    leading is 0.79, so below ~130 a cap can peek before it moves. */
	headlineRise: { value: 140, min: 60, max: 220, step: 1 },
	/** Ease power for the headline (power family, .out). 4 snaps each
	    line up and lets it settle; 2 rises evenly. */
	headlineEasePower: { value: 4, min: 1, max: 4, step: 1 },
} satisfies Controls;
