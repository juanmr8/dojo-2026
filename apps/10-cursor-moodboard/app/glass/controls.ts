/* Glass's taste values. Long planes of dark glass, tilted and stacked
   like louvres, of uneven widths, bent by a slow refraction and smeared
   with light along their length; their feet and tips dissolve into a
   dark, noisy stipple. Black and white almost everywhere. The pointer
   uncovers it in crumbly territories, as /type does: a core with a
   glimpse of red, a lit ring in black and white, a dim grey ring full of
   holes, then only a ghost. Film grain over all of it, darkest where
   the glass thins out. Comments say what the eye should feel. */

import type { Controls } from '@juan/tweakit';

export const CONTROLS = {
	/** Tilt of the planes, degrees from horizontal, running down to the
	    right. */
	angle: { value: 48, min: 0, max: 90, step: 1 },
	/** Pitch of the stack, px: one plane per pitch across the tilt.
	    Wide: a few fat slabs; narrow: blinds. */
	bandWidth: { value: 186, min: 30, max: 300, step: 1 },
	/** Share of each pitch left dark between planes. 0: louvres that
	    touch, every lit edge sitting on the shadow of the step below. */
	gap: { value: 0, min: 0, max: 0.8, step: 0.01 },
	/** How unequal the planes are: 0 all one width; up, some thin to
	    slivers between the wide ones. */
	widthJitter: { value: 0.41, min: 0, max: 1, step: 0.01 },
	/** Feather of each plane's foot into the dark, px. Wide: the step
	    melts into noise under the next one instead of being cut. */
	edgeSoftness: { value: 160, min: 0, max: 160, step: 1 },
	/** Planes in the stack. Few: a sculpture; many: a field. */
	planeCount: { value: 11, min: 1, max: 24, step: 1 },
	/** Length of a plane, px, before jitter. */
	planeLength: { value: 570, min: 200, max: 2400, step: 10 },
	/** How much the planes differ in length and slide along their axis.
	    0: a regular stripe block; up: separate, loose planes. */
	lengthJitter: { value: 0.84, min: 0, max: 1, step: 0.01 },
	/** Slide of each plane along its length against the one below it,
	    px: what turns parallel planes into steps. */
	stepOffset: { value: 80, min: -300, max: 300, step: 1 },
	/** Length of each end's fade into the dark, px. Long: the planes
	    dissolve like smoke at their tips. */
	endFeather: { value: 320, min: 10, max: 600, step: 1 },
	/** Cut of each tip: 0 square to the plane; 1 level with the
	    horizon, so the stack's ends read as slabs, not stripes. */
	tipCut: { value: 0.8, min: 0, max: 1.5, step: 0.01 },
	/** Width of the outermost planes, × a centre plane's: they turn
	    edge-on and thin out to lines. */
	outerThin: { value: 0.2, min: 0.02, max: 1, step: 0.01 },
	/** How far the glass bends what is behind it, px: the planes' edges
	    waver and the light swims. 0: ruled straight. */
	refract: { value: 30, min: 0, max: 80, step: 0.5 },

	/** Saturation of the cold rim. */
	saturation: { value: 1, min: 0, max: 1, step: 0.01 },
	/** Lightness of the glass where the light falls on it. Low: dark
	    glass that only its rims and smears pull out of the black. */
	bodyLight: { value: 0.8, min: 0.05, max: 0.8, step: 0.01 },
	/** Lightness away from the light, × bodyLight: how deep it goes. */
	depth: { value: 0, min: 0, max: 1, step: 0.01 },
	/** Direction of the ambient key light, degrees: 0 right, 90 up.
	    The lamp behind the glass follows the pointer; this is the room. */
	lightAngle: { value: 70, min: 0, max: 360, step: 1 },
	/** How dark the foot of each step falls under the one above. */
	shadow: { value: 0.65, min: 0, max: 1, step: 0.01 },
	/** Strength of the streak of light smeared along each plane, each
	    in its own place and length: the planes are not flat slabs. */
	smear: { value: 0.8, min: 0, max: 1.5, step: 0.01 },

	/** Width of the lit-edge highlight, px. Thin: a glint; wide: a
	    glow down the plane. */
	rimWidth: { value: 1.6, min: 0.3, max: 12, step: 0.1 },
	/** Strength of the near-white highlight on the lit side. */
	highlight: { value: 1, min: 0, max: 2, step: 0.01 },
	/** Strength of the cold rim on the dark side of every edge and in
	    the dissolving tips. */
	coldRim: { value: 0.35, min: 0, max: 2, step: 0.01 },
	/** Hue of the cold rim, degrees. 200: cyan into blue. */
	rimHue: { value: 205, min: 0, max: 360, step: 1 },
	/** How far the colour channels pull apart at a rim, px: the light
	    splitting in the glass's edge. */
	chroma: { value: 2.2, min: 0, max: 14, step: 0.1 },

	/** Strength of the film grain; it darkens as much as it lifts, and
	    doubles in the shadows and the feathers. */
	grainAlpha: { value: 0.26, min: 0, max: 0.8, step: 0.01 },
	/** Size of one grain, px. */
	grainSize: { value: 1, min: 1, max: 4, step: 1 },
	/** How hard the grain breaks up every feather (plane feet, tips,
	    ring edges): 0, smooth gradients; up, a stipple like sprayed
	    paint reaching deep into the glass. */
	featherGrain: { value: 2.11, min: 0, max: 2.5, step: 0.01 },

	/** Lens: shaped from the inner radius to the outer, px. */
	lensInner: { value: 0, min: 0, max: 600, step: 2 },
	lensOuter: { value: 460, min: 80, max: 1200, step: 2 },
	/** Shape of the thinning. Above 1: the open core holds longer. */
	falloffPower: { value: 1.1, min: 0.5, max: 5, step: 0.1 },
	/** Seconds the lens takes to catch the pointer. */
	lensLag: { value: 0.7, min: 0, max: 1.2, step: 0.01 },
	/** Noise cells per 100 px. Low: broad continents torn off the
	    rings; high: a salt-and-pepper rim. */
	noiseScale: { value: 0.9, min: 0.1, max: 6, step: 0.05 },
	/** How hard the noise tears the rings. 0: clean circles. */
	noiseAmp: { value: 0.23, min: 0, max: 1, step: 0.01 },
	/** Weight of the finer noise octaves: 0, smooth continents; up,
	    every edge crumbles at small scale too. */
	noiseDetail: { value: 0.09, min: 0, max: 1.5, step: 0.01 },
	/** How fast the tear crawls with the pointer still. */
	noiseSpeed: { value: 1.16, min: 0, max: 2, step: 0.01 },
	/** Width of each ring's edge, on the lens's own scale: the speckled
	    band between territories. Short: torn; long: a fog. */
	maskFeather: { value: 0.21, min: 0.005, max: 0.4, step: 0.005 },

	/** Rings, as a share of the way from the lens centre (0) to the
	    outer radius (1), noise included: the lit ring, the glass at full
	    light, the lamp shining through it, up to here… */
	litUntil: { value: 0.84, min: 0, max: 1, step: 0.01 },
	/** …then the muted ring, dim grey and grainy; past this, ghost. */
	mutedUntil: { value: 0.63, min: 0, max: 1, step: 0.01 },
	/** Brightness of the muted ring, × the lit one. */
	mutedLevel: { value: 0.32, min: 0, max: 1, step: 0.01 },
	/** Share of the muted ring punched out to black: the empty cells. */
	mutedHoles: { value: 0.45, min: 0, max: 1, step: 0.01 },
	/** The lamp: a light behind the planes at the pointer. Its hue
	    at the centre, degrees; it goes white as it spreads. */
	lightHue: { value: 8, min: 0, max: 360, step: 1 },
	/** Saturation of the lamp's centre. Low: a hint of warmth in the
	    light itself, never paint on the glass. */
	lightSaturation: { value: 0.4, min: 0, max: 1, step: 0.01 },
	/** Reach of the lamp, px. */
	lightRadius: { value: 230, min: 40, max: 800, step: 2 },
	/** Shape of its fall-off: 1, a long soft tail; 2, a pool of light
	    with an edge. */
	lightPower: { value: 1.3, min: 0.5, max: 3, step: 0.05 },
	/** Strength of the lamp through the glass and on the edges. */
	lightIntensity: { value: 0.9, min: 0, max: 3, step: 0.01 },
	/** Strength of the lamp seen directly, in the gaps and where the
	    glass thins: the haze between the sheets. */
	gapBleed: { value: 0.35, min: 0, max: 1.5, step: 0.01 },
	/** Strength of the lamp past the rings: a lamp behind a dark sheet,
	    so the field is never dead near the pointer. */
	ghostLight: { value: 0.22, min: 0, max: 1, step: 0.01 },
	/** Strength of the material outside the lens. Barely there: felt
	    more than seen. */
	ghostAlpha: { value: 0.035, min: 0, max: 0.4, step: 0.005 },
	/** Seconds the lens takes to open when the pointer arrives. */
	revealDuration: { value: 0.6, min: 0.02, max: 2, step: 0.01 },
	/** Seconds it takes to close when the pointer leaves. */
	hideDuration: { value: 0.9, min: 0.02, max: 3, step: 0.01 },
} satisfies Controls;
