/* ─────────────────────────────────────────────────────────────────────
   Ease — a row's easing as one cubic-bezier. No UI here.

   parse   — GSAP names (power2.out, Power2.easeOut, quad.out, none…)
             and CSS (ease, linear, cubic-bezier(…)) → Curve. Springs,
             steps, elastic, bounce and custom functions stay null.
   solve   — bezierFn: the curve as t → progress, for GSAP live use.
   apply   — swaps the ease on every live animation behind a row:
             GSAP tweens (the parsed ease function, no re-init) and
             WAAPI / CSS (timing easing, or keyframe easings when that
             is where the runtime put it). Originals are kept per
             handle, so null restores exactly and re-applying never
             compounds. liveEase() tells keyframes.ts what to lift off
             and put back around a props / keys rebuild.
   copy    — easeLine: one paste-ready line an LLM can apply.
   ──────────────────────────────────────────────────────────────────── */

import type { Bar } from './capture';

/** cubic-bezier x1, y1, x2, y2: x in [0, 1], y may overshoot. */
export type Curve = [number, number, number, number];

export type EaseGroup = 'linear' | 'gsap' | 'css';

const LINEAR: Curve = [0, 0, 1, 1];

/* ── presets ───────────────────────────────────────────────────────── */

/** Cubic approximations (easings.net); GSAP families as in / out / inOut. */
const FAMILIES: [string, Curve, Curve, Curve][] = [
	['power1', [0.11, 0, 0.5, 0], [0.5, 1, 0.89, 1], [0.45, 0, 0.55, 1]],
	['power2', [0.32, 0, 0.67, 0], [0.33, 1, 0.68, 1], [0.65, 0, 0.35, 1]],
	['power3', [0.5, 0, 0.75, 0], [0.25, 1, 0.5, 1], [0.76, 0, 0.24, 1]],
	['power4', [0.64, 0, 0.78, 0], [0.22, 1, 0.36, 1], [0.83, 0, 0.17, 1]],
	['sine', [0.12, 0, 0.39, 0], [0.61, 1, 0.88, 1], [0.37, 0, 0.63, 1]],
	['expo', [0.7, 0, 0.84, 0], [0.16, 1, 0.3, 1], [0.87, 0, 0.13, 1]],
	['circ', [0.55, 0, 1, 0.45], [0, 0.55, 0.45, 1], [0.85, 0, 0.15, 1]],
	[
		'back',
		[0.36, 0, 0.66, -0.56],
		[0.34, 1.56, 0.64, 1],
		[0.68, -0.6, 0.32, 1.6],
	],
];

const CSS_KEYWORDS: Record<string, Curve> = {
	ease: [0.25, 0.1, 0.25, 1],
	'ease-in': [0.42, 0, 1, 1],
	'ease-out': [0, 0, 0.58, 1],
	'ease-in-out': [0.42, 0, 0.58, 1],
};

/** Grouped for a picker: linear, then GSAP families (in, out, inOut), then CSS. */
export const EASE_PRESETS: { name: string; curve: Curve; group: EaseGroup }[] =
	[
		{ name: 'linear', curve: LINEAR, group: 'linear' },
		...FAMILIES.flatMap(([family, i, o, io]) => [
			{ name: `${family}.in`, curve: i, group: 'gsap' as const },
			{ name: `${family}.out`, curve: o, group: 'gsap' as const },
			{ name: `${family}.inOut`, curve: io, group: 'gsap' as const },
		]),
		...Object.entries(CSS_KEYWORDS).map(([name, curve]) => ({
			name,
			curve,
			group: 'css' as const,
		})),
	];

const NEAR = 0.005;

const presetOf = (c: Curve) =>
	EASE_PRESETS.find(p => p.curve.every((v, i) => Math.abs(v - c[i]) <= NEAR));

/** The preset this curve is (within ~0.005), else null. */
export const presetName = (c: Curve): string | null =>
	presetOf(c)?.name ?? null;

/* ── parse ─────────────────────────────────────────────────────────── */

const ALIASES: Record<string, string> = {
	quad: 'power1',
	cubic: 'power2',
	quart: 'power3',
	quint: 'power4',
	strong: 'power4',
};
const DIRECTIONS: Record<string, 0 | 1 | 2> = {
	in: 0,
	easein: 0,
	out: 1,
	easeout: 1,
	inout: 2,
	easeinout: 2,
};
const LINEAR_NAMES = new Set(['linear', 'none', 'power0', 'linear.none']);
/** back's default overshoot; the cubic only approximates that one. */
const BACK = 1.70158;

function cubicBezier(s: string): Curve | null {
	const m = /^cubic-bezier\(([^)]*)\)$/.exec(s);
	if (!m) return null;
	const n = m[1].split(',').map(Number);
	if (n.length !== 4 || n.some(v => !Number.isFinite(v))) return null;
	if (n[0] < 0 || n[0] > 1 || n[2] < 0 || n[2] > 1) return null;
	return n as Curve;
}

function gsapName(s: string): Curve | null {
	const m = /^([a-z]+\d?)(?:\.([a-z]+))?(?:\(([^)]*)\))?$/.exec(s);
	if (!m) return null;
	const [, raw, dir = 'out', param] = m;
	const family = ALIASES[raw] ?? raw;
	if (LINEAR_NAMES.has(family) && !param) return LINEAR;
	const curves = FAMILIES.find(f => f[0] === family);
	const d = DIRECTIONS[dir];
	if (!curves || d === undefined) return null;
	if (param !== undefined && param.trim() !== '') {
		if (family !== 'back' || Math.abs(Number(param) - BACK) > 0.01) return null;
	}
	return curves[d + 1] as Curve;
}

/** A single cubic for the ease string, or null (springs, steps, elastic,
    bounce, rough, custom functions, track()'s '—'). */
export function toCurve(ease: string): Curve | null {
	const s = ease.trim().toLowerCase().replace(/\s+/g, '');
	if (!s || s === '—' || s === 'custom') return null;
	if (s.startsWith('steps(') || s.startsWith('linear(')) return null;
	if (CSS_KEYWORDS[s]) return [...CSS_KEYWORDS[s]];
	if (LINEAR_NAMES.has(s) || s === 'linear.easenone') return [...LINEAR];
	if (s.startsWith('cubic-bezier(')) return cubicBezier(s);
	const curve = gsapName(s);
	return curve && [...curve];
}

/* ── format ────────────────────────────────────────────────────────── */

const num = (v: number) => String(+v.toFixed(3));

/** `cubic-bezier(0.25, 0.1, 0.25, 1)`. */
export const cssEase = (c: Curve) => `cubic-bezier(${c.map(num).join(', ')})`;

/* ── solve ─────────────────────────────────────────────────────────── */

/** The curve as progress over time: Newton on x(t), bisection when it stalls. */
export function bezierFn([x1, y1, x2, y2]: Curve): (t: number) => number {
	if (x1 === y1 && x2 === y2) return t => t;
	// Polynomial coefficients of B(s) = ((a·s + b)·s + c)·s.
	const cx = 3 * x1;
	const bx = 3 * (x2 - x1) - cx;
	const ax = 1 - cx - bx;
	const cy = 3 * y1;
	const by = 3 * (y2 - y1) - cy;
	const ay = 1 - cy - by;
	const x = (s: number) => ((ax * s + bx) * s + cx) * s;
	const y = (s: number) => ((ay * s + by) * s + cy) * s;
	const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
	const EPS = 1e-10;

	const solve = (t: number) => {
		let s = t;
		for (let i = 0; i < 12; i++) {
			const err = x(s) - t;
			if (Math.abs(err) < EPS) return s;
			const d = dx(s);
			if (Math.abs(d) < 1e-9) break;
			s -= err / d;
		}
		let lo = 0;
		let hi = 1;
		s = t;
		while (hi - lo > 1e-12) {
			const v = x(s);
			if (Math.abs(v - t) < EPS) return s;
			if (v < t) lo = s;
			else hi = s;
			s = (lo + hi) / 2;
		}
		return s;
	};

	return t => (t <= 0 ? 0 : t >= 1 ? 1 : y(solve(t)));
}

/* ── apply to the runtime ──────────────────────────────────────────── */

type EaseFn = (p: number) => number;

/** The internals of a GSAP tween this module touches (gsap 3.15). */
type GsapTween = {
	_ease?: EaseFn;
	/** easeReverse / yoyoEase; equal to _ease when yoyoEase: true. */
	_rEase?: EaseFn;
	/** The one of the two render() cached for the current direction. */
	_invEase?: EaseFn;
	_inv?: boolean;
	_initted?: boolean;
	_tTime: number;
	vars: Record<string, unknown>;
	timeline?: GsapTween & {
		getChildren(nested?: boolean, tweens?: boolean, tl?: boolean): GsapTween[];
	};
	render(totalTime: number, suppressEvents?: boolean, force?: boolean): unknown;
};

type GsapOriginal = {
	ease?: EaseFn;
	rEase?: EaseFn;
	hadVars: boolean;
	vars: unknown;
};
type WaapiOriginal = { easing: string; keyframes: Keyframe[] | null };

/** Per handle: what the code had before the first apply. */
const originals = new WeakMap<object, GsapOriginal | WaapiOriginal>();
/** Per row key: the ease string the code had, for baseEase(). */
const baseStrings = new WeakMap<object, string>();
/** Per row key: the curve applied now, for liveEase(). */
const liveCurves = new WeakMap<object, Curve>();

/** A keyframes tween eases its inner timeline, and its own props (the
    ones outside keyframes) with its own ease. */
const withKeyframes = (t: GsapTween): GsapTween[] =>
	t.vars.keyframes && t.timeline ? [t, t.timeline] : [t];

/** The ease functions that actually run. A staggered tween runs one child
    tween per target (its own ease is 'none'), each maybe with keyframes
    (props.ts builds those for keys in between). */
function gsapLeaves(t: GsapTween): GsapTween[] {
	const tl = t.timeline;
	if (!tl) return [t];
	if (t.vars.keyframes) return withKeyframes(t);
	return tl.getChildren(true, true, false).flatMap(withKeyframes);
}

/** gsap's own parser, for restoring a tween first initted after the swap. */
function parseEase(name: unknown): EaseFn | undefined {
	const gsap = (
		globalThis as {
			gsap?: { parseEase(e: unknown): EaseFn; defaults(): { ease?: unknown } };
		}
	).gsap;
	return gsap?.parseEase(name ?? gsap.defaults().ease ?? 'power1.out');
}

// Swap the parsed function, not vars + invalidate(): render() calls
// this._ease(time / dur) every frame against the start values recorded at
// init, so a new function changes the shape with no re-record and no jump;
// invalidate() would re-read the targets' current (mid-tween) values as the
// new start. vars.ease is set too so a later init or invalidate keeps it.
function easeGsap(tween: GsapTween, fn: EaseFn | null) {
	const isTween = !tween.vars.keyframes || !tween.timeline;
	for (const leaf of gsapLeaves(tween)) {
		let orig = originals.get(leaf) as GsapOriginal | undefined;
		if (!orig) {
			if (!fn) continue;
			orig = {
				ease: leaf._ease,
				rEase: leaf._rEase,
				hadVars: Object.hasOwn(leaf.vars, 'ease'),
				vars: leaf.vars.ease,
			};
			originals.set(leaf, orig);
		}
		const sharedReverse = orig.rEase !== undefined && orig.rEase === orig.ease;
		if (fn) {
			leaf._ease = fn;
			if (sharedReverse) leaf._rEase = fn;
			if (isTween) leaf.vars.ease = fn;
			continue;
		}
		if (isTween && orig.hadVars) leaf.vars.ease = orig.vars;
		else if (isTween) delete leaf.vars.ease;
		const ease =
			orig.ease ?? (leaf._initted ? parseEase(orig.vars) : undefined);
		if (ease || !leaf._initted) {
			leaf._ease = ease;
			if (sharedReverse) leaf._rEase = ease;
		}
		originals.delete(leaf);
	}
	for (const leaf of gsapLeaves(tween))
		if (leaf._invEase) leaf._invEase = leaf._inv ? leaf._rEase : leaf._ease;
	// Forced: a paused or scrubbed tween shows the new shape at once.
	tween.render(tween._tTime, true, true);
}

/** Where a WAAPI effect keeps its easing: timing, or (CSS animations,
    Motion's per-keyframe eases) the keyframes, with timing linear. */
const onKeyframes = (a: Animation, effect: KeyframeEffect) =>
	(typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation) ||
	((effect.getTiming().easing ?? 'linear') === 'linear' &&
		effect.getKeyframes().some(k => k.easing && k.easing !== 'linear'));

/** getKeyframes() adds computedOffset; setKeyframes() wants what it takes. */
const clean = (frames: ComputedKeyframe[]): Keyframe[] =>
	frames.map(f => {
		const frame: Keyframe = { ...f };
		delete frame.computedOffset;
		return frame;
	});

// A CSS animation's timing-function lives on its keyframes (one easing per
// segment, as animation-timing-function means), so those are replaced and
// the timing stays linear. setKeyframes() detaches a CSSAnimation from its
// @keyframes rule until reload; restore writes the captured frames back.
function easeWaapi(a: Animation, curve: Curve | null) {
	const effect = a.effect;
	if (!(effect instanceof KeyframeEffect)) return;
	let orig = originals.get(a) as WaapiOriginal | undefined;
	if (!orig) {
		if (!curve) return;
		orig = {
			easing: effect.getTiming().easing ?? 'linear',
			keyframes: onKeyframes(a, effect) ? clean(effect.getKeyframes()) : null,
		};
		originals.set(a, orig);
	}
	if (!curve) {
		if (orig.keyframes) effect.setKeyframes(orig.keyframes);
		else effect.updateTiming({ easing: orig.easing });
		originals.delete(a);
		return;
	}
	const easing = cssEase(curve);
	if (!orig.keyframes) return effect.updateTiming({ easing });
	effect.setKeyframes(orig.keyframes.map(k => ({ ...k, easing })));
}

/** Live, on every animation behind the row; null restores the code's ease. */
export function applyEase(bar: Bar, c: Curve | null): void {
	if (bar.kind === 'track') return;
	const fn = c && bezierFn(c);
	for (const key of bar.keys) {
		if (c && !baseStrings.has(key)) baseStrings.set(key, bar.ease);
		if (c) liveCurves.set(key, c);
		else {
			baseStrings.delete(key);
			liveCurves.delete(key);
		}
		if (typeof Animation !== 'undefined' && key instanceof Animation)
			easeWaapi(key, c);
		else easeGsap(key as GsapTween, fn);
	}
}

/** The curve applied to the row now, or null when it runs the code's ease.
    keyframes.ts lifts it off and back on around a rebuild. */
export function liveEase(bar: Pick<Bar, 'keys'>): Curve | null {
	const [first] = bar.keys;
	return (first && liveCurves.get(first)) ?? null;
}

/** The row's ease as the code wrote it: a rescan after a live GSAP swap
    reads 'custom', so this is what the drift guard compares. */
export function baseEase(bar: Bar): string {
	const [first] = bar.keys;
	return (first && baseStrings.get(first)) ?? bar.ease;
}

/* ── copy ──────────────────────────────────────────────────────────── */

/** One paste-ready line: GSAP preset name or CustomEase, Motion / WAAPI
    array and string, CSS timing function. */
export function easeLine(c: Curve, kind: Bar['kind']): string {
	const preset = presetOf(c);
	const css = cssEase(c);
	if (kind === 'gsap') {
		if (preset?.group === 'linear') return `ease: 'none'`;
		if (preset?.group === 'gsap') return `ease: '${preset.name}'`;
		const path = `M0,0 C${num(c[0])},${num(c[1])} ${num(c[2])},${num(c[3])} 1,1`;
		return `ease: CustomEase.create('custom', '${path}') // gsap.registerPlugin(CustomEase)`;
	}
	if (kind === 'css') {
		const keyword = preset && preset.group !== 'gsap' ? preset.name : css;
		return `timing-function: ${keyword};`;
	}
	if (kind === 'waapi')
		return `ease: [${c.map(num).join(', ')}] // Motion · WAAPI: easing: '${css}'`;
	return css;
}
