/* ─────────────────────────────────────────────────────────────────────
   Effects — a library of ready-made entrance / emphasis / text / exit
   effects for the Tuner's ★ Effects tab. Each one is plain data: an
   EffectPayload the Timeline applies when a card is dropped on a row,
   plus the library metadata the panel searches and groups by.

   tag   — the library whose idiom the effect comes from (how you'd
           write it by hand: a GSAP from-tween, a CSS @keyframes, a
           Motion animate()). The payload itself is neutral.
   group — entrance / emphasis / text / exit, the panel's sections.

   toWaapi() turns a payload into Web Animations keyframes for the
   previews (and anything else that wants to play one directly).
   ──────────────────────────────────────────────────────────────────── */

// keep in sync with _timeline/keyframes.ts
export const EFFECT_MIME = 'application/x-timeline-effect';
// keep in sync with _timeline/keyframes.ts
export type EffectPayload = {
	name: string;
	/** Neutral props → keyframes at 0..1 of the duration. Units: x/y/blur px, rotate deg, scale/opacity unitless; clipPath a CSS string. */
	frames: Partial<
		Record<
			'opacity' | 'x' | 'y' | 'scale' | 'rotate' | 'blur' | 'clipPath',
			{ at: number; value: number | string }[]
		>
	>;
	ease?: [number, number, number, number];
	/** ms */
	duration?: number;
};

export type EffectProp = keyof EffectPayload['frames'];
export type EffectTag = 'gsap' | 'css' | 'motion';
export type EffectGroup = 'entrance' | 'emphasis' | 'text' | 'exit';

export type Effect = {
	id: string;
	tag: EffectTag;
	group: EffectGroup;
	keywords: string[];
	/** Text effects: per-letter / per-word offset in ms. Not part of the
	    payload — the timeline applies one row at a time; stagger rows by hand. */
	stagger?: number;
	payload: EffectPayload;
};

export const TAGS: EffectTag[] = ['gsap', 'css', 'motion'];
export const GROUPS: EffectGroup[] = ['entrance', 'emphasis', 'text', 'exit'];
export const TAG_LABEL: Record<EffectTag, string> = {
	gsap: 'GSAP',
	css: 'CSS',
	motion: 'Motion',
};

/* ── Eases (cubic-bezier) ──────────────────────────────────────────── */

type Ease = [number, number, number, number];
const EASE = {
	linear: [0, 0, 1, 1],
	css: [0.25, 0.1, 0.25, 1], // CSS `ease`
	inOut: [0.65, 0, 0.35, 1], // in-out cubic
	in: [0.32, 0, 0.67, 0], // in cubic
	out: [0.33, 1, 0.68, 1], // out cubic, GSAP power2.out-ish
	expo: [0.16, 1, 0.3, 1], // out expo, GSAP expo.out-ish
	back: [0.34, 1.56, 0.64, 1], // out back, a touch of overshoot
	apple: [0.25, 0.1, 0, 1], // long, soft settle
} satisfies Record<string, Ease>;

/** Two-key track: value a at 0, value b at 1. */
const from = <T extends number | string>(a: T, b: T) => [
	{ at: 0, value: a },
	{ at: 1, value: b },
];
/** Multi-key track from [at, value] pairs (must start at 0, end at 1). */
const keys = (...pairs: [number, number | string][]) =>
	pairs.map(([at, value]) => ({ at, value }));

function effect(
	id: string,
	tag: EffectTag,
	group: EffectGroup,
	keywords: string[],
	payload: Omit<EffectPayload, 'name'> & { name?: string },
	stagger?: number
): Effect {
	const name =
		payload.name ?? id.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
	return { id, tag, group, keywords, stagger, payload: { ...payload, name } };
}

/* ── The library ───────────────────────────────────────────────────── */

export const EFFECTS: Effect[] = [
	// Entrance
	effect('fade', 'css', 'entrance', ['opacity', 'appear', 'in'], {
		frames: { opacity: from(0, 1) },
		ease: EASE.css,
		duration: 500,
	}),
	effect('fade-up', 'gsap', 'entrance', ['rise', 'y', 'reveal', 'from'], {
		name: 'Fade up',
		frames: { opacity: from(0, 1), y: from(24, 0) },
		ease: EASE.out,
		duration: 700,
	}),
	effect('fade-down', 'gsap', 'entrance', ['drop', 'y', 'from'], {
		name: 'Fade down',
		frames: { opacity: from(0, 1), y: from(-24, 0) },
		ease: EASE.out,
		duration: 700,
	}),
	effect('slide-left', 'motion', 'entrance', ['x', 'from right', 'in'], {
		name: 'Slide left',
		frames: { opacity: from(0, 1), x: from(40, 0) },
		ease: EASE.expo,
		duration: 700,
	}),
	effect('slide-right', 'motion', 'entrance', ['x', 'from left', 'in'], {
		name: 'Slide right',
		frames: { opacity: from(0, 1), x: from(-40, 0) },
		ease: EASE.expo,
		duration: 700,
	}),
	effect('blur-in', 'css', 'entrance', ['filter', 'focus', 'soft'], {
		name: 'Blur in',
		frames: { opacity: from(0, 1), blur: from(12, 0) },
		ease: EASE.out,
		duration: 700,
	}),
	effect(
		'blur-up',
		'motion',
		'entrance',
		['apple', 'title', 'hero', 'filter'],
		{
			name: 'Blur up',
			frames: { opacity: from(0, 1), y: from(16, 0), blur: from(10, 0) },
			ease: EASE.apple,
			duration: 1000,
		}
	),
	effect('scale-pop', 'motion', 'entrance', ['overshoot', 'spring', 'pop'], {
		name: 'Scale pop',
		frames: {
			opacity: keys([0, 0], [0.4, 1], [1, 1]),
			scale: keys([0, 0.6], [0.6, 1.08], [1, 1]),
		},
		ease: EASE.out,
		duration: 600,
	}),
	effect('zoom-in', 'css', 'entrance', ['scale', 'grow'], {
		name: 'Zoom in',
		frames: { opacity: from(0, 1), scale: from(0.8, 1) },
		ease: EASE.out,
		duration: 500,
	}),
	effect('rotate-in', 'gsap', 'entrance', ['spin', 'turn'], {
		name: 'Rotate in',
		frames: { opacity: from(0, 1), rotate: from(-90, 0), scale: from(0.8, 1) },
		ease: EASE.back,
		duration: 700,
	}),
	effect('flip-up', 'gsap', 'entrance', ['rotate', 'tilt', 'card'], {
		name: 'Flip up',
		frames: { opacity: from(0, 1), rotate: from(12, 0), y: from(30, 0) },
		ease: EASE.expo,
		duration: 800,
	}),
	effect('clip-reveal-up', 'gsap', 'entrance', ['mask', 'wipe', 'clip-path'], {
		name: 'Clip reveal up',
		frames: {
			clipPath: from('inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'),
		},
		ease: EASE.inOut,
		duration: 800,
	}),
	effect(
		'clip-reveal-left',
		'gsap',
		'entrance',
		['mask', 'wipe', 'clip-path'],
		{
			name: 'Clip reveal left',
			frames: {
				clipPath: from('inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)'),
			},
			ease: EASE.inOut,
			duration: 800,
		}
	),
	effect('drop-in', 'gsap', 'entrance', ['bounce', 'fall', 'gravity'], {
		name: 'Drop in',
		frames: {
			opacity: keys([0, 0], [0.2, 1], [1, 1]),
			y: keys([0, -60], [0.5, 0], [0.68, -14], [0.84, 0], [0.93, -4], [1, 0]),
		},
		ease: EASE.linear,
		duration: 900,
	}),

	// Emphasis
	effect('shake', 'css', 'emphasis', ['error', 'no', 'x'], {
		frames: {
			x: keys(
				[0, 0],
				[0.1, -8],
				[0.3, 8],
				[0.5, -6],
				[0.7, 6],
				[0.9, -2],
				[1, 0]
			),
		},
		ease: EASE.linear,
		duration: 500,
	}),
	effect('wiggle', 'css', 'emphasis', ['rotate', 'jiggle', 'attention'], {
		frames: {
			rotate: keys([0, 0], [0.2, -8], [0.4, 8], [0.6, -5], [0.8, 3], [1, 0]),
		},
		ease: EASE.inOut,
		duration: 600,
	}),
	effect('pulse', 'css', 'emphasis', ['scale', 'breathe', 'beat'], {
		frames: { scale: keys([0, 1], [0.5, 1.06], [1, 1]) },
		ease: EASE.inOut,
		duration: 900,
	}),
	effect('heartbeat', 'css', 'emphasis', ['scale', 'love', 'beat'], {
		frames: {
			scale: keys(
				[0, 1],
				[0.14, 1.15],
				[0.28, 1],
				[0.42, 1.15],
				[0.7, 1],
				[1, 1]
			),
		},
		ease: EASE.inOut,
		duration: 1200,
	}),
	effect('rubber-band', 'css', 'emphasis', ['scale', 'elastic', 'stretch'], {
		name: 'Rubber band',
		frames: {
			scale: keys(
				[0, 1],
				[0.3, 1.25],
				[0.4, 0.8],
				[0.5, 1.15],
				[0.65, 0.95],
				[0.75, 1.05],
				[1, 1]
			),
		},
		ease: EASE.linear,
		duration: 900,
	}),
	effect('tada', 'css', 'emphasis', ['scale', 'rotate', 'celebrate'], {
		frames: {
			scale: keys([0, 1], [0.1, 0.9], [0.3, 1.1], [0.9, 1.1], [1, 1]),
			rotate: keys(
				[0, 0],
				[0.1, -3],
				[0.3, 3],
				[0.5, -3],
				[0.7, 3],
				[0.9, -3],
				[1, 0]
			),
		},
		ease: EASE.linear,
		duration: 1000,
	}),
	effect('float', 'motion', 'emphasis', ['hover', 'idle', 'bob', 'y'], {
		frames: { y: keys([0, 0], [0.5, -8], [1, 0]) },
		ease: EASE.inOut,
		duration: 2000,
	}),

	// Text — preview per letter; apply per row (stagger noted, not in payload)
	effect(
		'letters-fade-up',
		'gsap',
		'text',
		['split', 'chars', 'stagger', 'letter', 'splittext'],
		{
			name: 'Letters fade up',
			frames: { opacity: from(0, 1), y: from(14, 0) },
			ease: EASE.out,
			duration: 500,
		},
		40
	),
	effect(
		'words-blur-up',
		'motion',
		'text',
		['split', 'words', 'stagger', 'apple', 'filter'],
		{
			name: 'Words blur up',
			frames: { opacity: from(0, 1), y: from(10, 0), blur: from(8, 0) },
			ease: EASE.apple,
			duration: 800,
		},
		80
	),
	effect(
		'line-mask-up',
		'gsap',
		'text',
		['split', 'lines', 'mask', 'clip-path', 'reveal'],
		{
			name: 'Line mask up',
			frames: {
				y: from(20, 0),
				clipPath: from('inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'),
			},
			ease: EASE.expo,
			duration: 900,
		},
		100
	),

	// Exit
	effect('fade-out', 'css', 'exit', ['opacity', 'disappear', 'out'], {
		name: 'Fade out',
		frames: { opacity: from(1, 0) },
		ease: EASE.css,
		duration: 400,
	}),
	effect('blur-out', 'motion', 'exit', ['filter', 'dissolve', 'out'], {
		name: 'Blur out',
		frames: { opacity: from(1, 0), blur: from(0, 12) },
		ease: EASE.in,
		duration: 500,
	}),
	effect('slide-down-out', 'gsap', 'exit', ['y', 'drop', 'leave', 'to'], {
		name: 'Slide down out',
		frames: { opacity: from(1, 0), y: from(0, 24) },
		ease: EASE.in,
		duration: 500,
	}),
	effect('zoom-out', 'css', 'exit', ['scale', 'shrink', 'leave'], {
		name: 'Zoom out',
		frames: { opacity: from(1, 0), scale: from(1, 0.8) },
		ease: EASE.in,
		duration: 400,
	}),
];

/** Lowercase haystack the panel's search matches against. */
export function haystack(e: Effect): string {
	return [e.payload.name, e.id, e.tag, TAG_LABEL[e.tag], e.group, ...e.keywords]
		.join(' ')
		.toLowerCase();
}

/* ── Payload → WAAPI keyframes ─────────────────────────────────────── */

type Key = { at: number; value: number | string };

/** Numbers interpolate; strings interpolate their numbers when both ends
    share a shape (inset(…) → inset(…)), else hold the earlier value. */
function lerp(a: number | string, b: number | string, t: number) {
	if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
	const sa = String(a);
	const sb = String(b);
	const re = /-?\d*\.?\d+/g;
	const na = sa.match(re) ?? [];
	const nb = sb.match(re) ?? [];
	if (na.length !== nb.length || sa.replace(re, '#') !== sb.replace(re, '#'))
		return a;
	let i = 0;
	return sa.replace(re, () => {
		const v = Number(na[i]) + (Number(nb[i]) - Number(na[i])) * t;
		i++;
		return String(Math.round(v * 1000) / 1000);
	});
}

/** A track's value at `at`: the key itself, or linear between neighbours. */
function sample(track: Key[], at: number): number | string {
	const sorted = [...track].sort((p, q) => p.at - q.at);
	const exact = sorted.find(k => k.at === at);
	if (exact) return exact.value;
	const next = sorted.findIndex(k => k.at > at);
	if (next <= 0) return sorted[next === 0 ? 0 : sorted.length - 1].value;
	const a = sorted[next - 1];
	const b = sorted[next];
	return lerp(a.value, b.value, (at - a.at) / (b.at - a.at));
}

const num = (v: number | string) => (typeof v === 'number' ? v : parseFloat(v));

/** Merge every prop's keys by `at` → one keyframe per offset, filling the
    props a key doesn't mention by linear interpolation. */
export function toWaapi(payload: EffectPayload): Keyframe[] {
	const tracks = payload.frames;
	const offsets = [
		...new Set(Object.values(tracks).flatMap(t => (t ?? []).map(k => k.at))),
	].sort((a, b) => a - b);
	return offsets.map(offset => {
		const at = (p: EffectProp) => {
			const t = tracks[p];
			return t && t.length ? sample(t, offset) : undefined;
		};
		const frame: Keyframe = { offset };
		const opacity = at('opacity');
		const x = at('x');
		const y = at('y');
		const scale = at('scale');
		const rotate = at('rotate');
		const blur = at('blur');
		const clipPath = at('clipPath');
		if (opacity !== undefined) frame.opacity = num(opacity);
		if (x !== undefined || y !== undefined)
			frame.translate = `${num(x ?? 0)}px ${num(y ?? 0)}px`;
		if (scale !== undefined) frame.scale = String(num(scale));
		if (rotate !== undefined) frame.rotate = `${num(rotate)}deg`;
		if (blur !== undefined) frame.filter = `blur(${num(blur)}px)`;
		if (clipPath !== undefined) frame.clipPath = String(clipPath);
		return frame;
	});
}

/** cubic-bezier(…) for WAAPI / CSS from a payload's ease. */
export const toEasing = (ease: EffectPayload['ease']) =>
	ease ? `cubic-bezier(${ease.join(', ')})` : 'ease';
