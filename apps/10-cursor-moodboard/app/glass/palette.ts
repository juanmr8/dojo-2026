/* The piece's two colours, derived from the Tuner's hue controls so
   the panel stays numeric. The glass itself is monochrome; `lamp` is
   the light's colour at its centre (its hue at unit luminance, so the
   tint never brightens or darkens it), `cold` the rim on the dark side
   of every edge. Pure. */

import { type Values } from '@juan/tweakit';

import { type CONTROLS } from './controls';

export type Rgb = readonly [number, number, number];

/** Lightness of the cold rim: bright enough to read on black. */
const COLD_LIGHT = 0.6;

/** HSL (degrees, 0–1, 0–1) to sRGB 0–1. */
function hsl(hue: number, sat: number, light: number): Rgb {
	const chroma = (1 - Math.abs(2 * light - 1)) * sat;
	const channel = (n: number) => {
		const k = (n + hue / 30) % 12;
		return light - chroma * 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
	};
	return [channel(0), channel(8), channel(4)];
}

/** Rec. 709 luma. */
const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export function palette(
	v: Pick<
		Values<typeof CONTROLS>,
		'lightHue' | 'lightSaturation' | 'rimHue' | 'saturation'
	>
) {
	const hue = hsl(v.lightHue, v.lightSaturation, 0.5);
	const weight = Math.max(luma(hue), 1e-3);
	return {
		lamp: [hue[0] / weight, hue[1] / weight, hue[2] / weight] as const,
		cold: hsl(v.rimHue, v.saturation, COLD_LIGHT),
	};
}
