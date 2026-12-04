/* ─────────────────────────────────────────────────────────────────────
   Prop catalog — every prop the "+ prop" dialog offers (prop-dialog.tsx),
   in GSAP's names for GSAP rows and CSS's for WAAPI / Motion / CSS rows.
   Each entry carries a "to" that shows at a glance what it does. The
   most used come first (COMMON_PROPS in props.ts, in its order); the
   rest are grouped. Only props that interpolate are listed.
   ──────────────────────────────────────────────────────────────────── */

import type { Kind } from './capture';
import { COMMON_PROPS } from './props';

export type PropEntry = { prop: string; to: string; group: string };

export const MOST_USED = 'Most used';

/** [group, GSAP name or null, CSS name or null, to]. */
const TABLE: [string, string | null, string | null, string][] = [
	['Transform', 'z', null, '100'],
	['Transform', 'rotation', null, '15'],
	['Transform', 'rotationX', null, '45'],
	['Transform', 'rotationY', null, '45'],
	['Transform', 'skewY', null, '10'],
	['Transform', 'scaleX', null, '1.2'],
	['Transform', 'scaleY', null, '1.2'],
	['Transform', 'transformOrigin', 'transform-origin', '50% 100%'],
	['Transform', 'transformPerspective', null, '800'],
	['Transform', 'perspective', 'perspective', '800px'],
	['Transform', null, 'perspective-origin', '50% 0%'],
	['Transform', 'offsetDistance', 'offset-distance', '100%'],
	['Visibility', 'autoAlpha', null, '0'],
	['Visibility', 'visibility', 'visibility', 'hidden'],
	['Effects', 'backdropFilter', 'backdrop-filter', 'blur(8px)'],
	['Effects', 'boxShadow', 'box-shadow', '0 12px 32px rgba(0,0,0,0.35)'],
	['Effects', 'textShadow', 'text-shadow', '0 2px 8px rgba(0,0,0,0.5)'],
	['Effects', 'maskPosition', 'mask-position', '0% 0%'],
	['Effects', 'maskSize', 'mask-size', '200%'],
	['Color', 'borderColor', 'border-color', '#38bdf8'],
	['Color', 'outlineColor', 'outline-color', '#38bdf8'],
	['Color', 'textDecorationColor', 'text-decoration-color', '#38bdf8'],
	['Color', 'caretColor', 'caret-color', '#38bdf8'],
	['Color', 'accentColor', 'accent-color', '#38bdf8'],
	['Background', 'backgroundPosition', 'background-position', '50% 0%'],
	['Background', 'backgroundSize', 'background-size', '120%'],
	[
		'Background',
		'backgroundImage',
		'background-image',
		'linear-gradient(90deg, #38bdf8, #a78bfa)',
	],
	['Box', 'borderWidth', 'border-width', '4px'],
	['Box', 'outlineWidth', 'outline-width', '4px'],
	['Box', 'outlineOffset', 'outline-offset', '4px'],
	['Box', 'padding', 'padding', '24px'],
	['Box', 'margin', 'margin', '24px'],
	['Box', null, 'width', '0px'],
	['Box', null, 'height', '0px'],
	['Box', 'minWidth', 'min-width', '0px'],
	['Box', 'maxWidth', 'max-width', '0px'],
	['Box', 'minHeight', 'min-height', '0px'],
	['Box', 'maxHeight', 'max-height', '0px'],
	['Box', null, 'border-radius', '24px'],
	['Position', 'top', 'top', '40px'],
	['Position', 'left', 'left', '40px'],
	['Position', 'right', 'right', '40px'],
	['Position', 'bottom', 'bottom', '40px'],
	['Position', null, 'inset', '0px'],
	['Position', 'zIndex', 'z-index', '10'],
	['Layout', 'gap', 'gap', '24px'],
	['Layout', 'flexGrow', 'flex-grow', '1'],
	['Layout', 'flexBasis', 'flex-basis', '0%'],
	['Layout', 'gridTemplateColumns', 'grid-template-columns', '1fr 2fr'],
	['Layout', 'aspectRatio', 'aspect-ratio', '1'],
	['Layout', 'objectPosition', 'object-position', '50% 0%'],
	['Type', 'fontSize', 'font-size', '48px'],
	['Type', 'fontWeight', 'font-weight', '700'],
	['Type', 'lineHeight', 'line-height', '1.5'],
	['Type', 'wordSpacing', 'word-spacing', '0.2em'],
	['Type', 'textIndent', 'text-indent', '2em'],
	['Type', 'fontVariationSettings', 'font-variation-settings', "'wght' 700"],
	['Type', 'textUnderlineOffset', 'text-underline-offset', '8px'],
	['Type', 'textDecorationThickness', 'text-decoration-thickness', '4px'],
	['SVG', 'fill', 'fill', '#38bdf8'],
	['SVG', 'stroke', 'stroke', '#38bdf8'],
	['SVG', 'strokeWidth', 'stroke-width', '4'],
	['SVG', 'strokeDashoffset', 'stroke-dashoffset', '0'],
	['SVG', 'strokeDasharray', 'stroke-dasharray', '100 100'],
	['SVG', 'fillOpacity', 'fill-opacity', '0'],
	['SVG', 'strokeOpacity', 'stroke-opacity', '0'],
	['Scroll', 'scrollTop', null, '400'],
	['Scroll', 'scrollLeft', null, '400'],
];

function build(side: 'gsap' | 'css'): PropEntry[] {
	const top = COMMON_PROPS[side].map(c => ({ ...c, group: MOST_USED }));
	const seen = new Set(top.map(c => c.prop));
	const rest = TABLE.flatMap(([group, gsap, css, to]) => {
		const prop = side === 'gsap' ? gsap : css;
		if (!prop || seen.has(prop)) return [];
		seen.add(prop);
		return [{ prop, to, group }];
	});
	return [...top, ...rest];
}

const CATALOG = { gsap: build('gsap'), css: build('css') };

/** Every prop a row of this kind can gain, most used first. */
export const catalogFor = (kind: Kind): PropEntry[] =>
	kind === 'track' ? [] : CATALOG[kind === 'gsap' ? 'gsap' : 'css'];
