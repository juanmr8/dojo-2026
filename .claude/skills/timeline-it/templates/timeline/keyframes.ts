/* ─────────────────────────────────────────────────────────────────────
   Keyframes — a row's props as per-prop keys, After Effects-style. No UI.

   read    — codeKeys(bar): the code's keys per prop, `at` 0..1 of one
             iteration. WAAPI / CSS from effect.getKeyframes() (offsets;
             implicit ends read as the element's value). GSAP from vars:
             to / from / fromTo, and keyframes in any of gsap's formats
             (read-only: canEditProps refuses them). Values the vars
             leave to the runtime (a to()'s start, a from()'s end) come
             from the started tween's PropTweens (`_pt`: .p / .s / .c,
             or .b / .e on strings), else the element's value now.
   edit    — Edit.frames: prop → keys, only props that differ from the
             code; [] removes a prop, a prop the code lacks is added.
             The older Edit.props (add / remove) still applies, and
             folds into frames on the next lane edit (overrides()).
             Edit.fromFrames keeps the code's keys of each edited prop:
             "was", and the drift guard (keysDrifted).
   apply   — reshape(): props + frames → one props.ts Spec, with the live
             ease lifted off and back on around the rebuild (ease.ts
             keeps per-handle originals a rebuild would orphan). A key
             equal to the code's runtime-decided end stays null, so a
             to() keeps starting from wherever the element is.
   copy    — framesLine(): GSAP vars or percentage keyframes, Motion
             arrays with times, CSS @keyframes; waapiFrames() for the
             report.
   effects — effectChange(): a Tuner effect dropped on a row, as a Change.
   ──────────────────────────────────────────────────────────────────── */

import type { Bar, GsapAnim, Kind } from './capture';
import { applyEase, liveEase, type Curve } from './ease';
import type { Change, Edit } from './edit';
import {
	applySpec,
	camel,
	canEditProps,
	codeFrames,
	codeVars,
	effectOf,
	GSAP_RESERVED,
	gsapGlobal,
	gsapValue,
	jsKey,
	jsValue,
	kebab,
	NOT_FRAME_PROPS,
	specOfProps,
	typedValue,
	type PropsEdit,
	type Spec,
} from './props';

/** One keyframe of one prop: `at` 0..1 of an iteration, value as the runtime takes it. */
export type Key = { at: number; value: string };
/** Per prop, its keys in time order. */
export type Frames = Record<string, Key[]>;
/** What reshape() applies: the add / remove edit and the keyed props. */
export type Shape = { props?: PropsEdit | null; frames?: Frames | null };

/* ── values ────────────────────────────────────────────────────────── */

const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const round = (n: number) => +n.toFixed(4);

/** '20px' → { n: 20, unit: 'px' }; null unless the value is one number. */
export function numeric(value: string): { n: number; unit: string } | null {
	const m = /^\s*(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([a-z%]*)\s*$/i.exec(
		value
	);
	return m ? { n: Number(m[1]), unit: m[2] } : null;
}

const numbersIn = (s: string) => (s.match(NUM) ?? []).map(Number);
/** The string around its numbers: blur(5px) → blur(#px). */
const skeleton = (s: string) => s.replace(NUM, '#').replace(/\s+/g, ' ').trim();
const unitsMatch = (a: string, b: string) => a === b || !a || !b;

/** Equal as the runtimes write them: 20 = 20px, blur(5px) = blur(5.0001px). */
export function sameValue(a: string, b: string): boolean {
	if (a.trim() === b.trim()) return true;
	const x = numeric(a);
	const y = numeric(b);
	if (x && y) return Math.abs(x.n - y.n) < 1e-3 && unitsMatch(x.unit, y.unit);
	if (skeleton(a) !== skeleton(b)) return false;
	const p = numbersIn(a);
	const q = numbersIn(b);
	return p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) < 1e-3);
}

/** a → b at t: numbers blend (also inside matching strings), units kept; else steps. */
function mix(a: string, b: string, t: number): string {
	const x = numeric(a);
	const y = numeric(b);
	if (x && y && unitsMatch(x.unit, y.unit))
		return `${round(x.n + (y.n - x.n) * t)}${x.unit || y.unit}`;
	if (skeleton(a) !== skeleton(b)) return t < 1 ? a : b;
	const q = numbersIn(b);
	let i = 0;
	return a.replace(NUM, m =>
		String(round(Number(m) + (q[i++] - Number(m)) * t))
	);
}

/** The value at `at`, between the keys around it (linear, as easeEach none). */
export function valueAt(keys: Key[], at: number): string {
	const next = keys.findIndex(k => k.at >= at);
	if (next < 0) return keys.at(-1)?.value ?? '';
	if (next === 0) return keys[0].value;
	const a = keys[next - 1];
	const b = keys[next];
	return mix(a.value, b.value, (at - a.at) / (b.at - a.at || 1));
}

export const sameKeys = (a: Key[], b: Key[]) =>
	a.length === b.length &&
	a.every(
		(k, i) => Math.abs(k.at - b[i].at) < 1e-4 && sameValue(k.value, b[i].value)
	);

const isObject = (v: unknown): v is Record<string, unknown> =>
	!!v && typeof v === 'object' && !Array.isArray(v);

/** A vars value as text; '' when the runtime decides (functions, objects). */
const text = (v: unknown) =>
	typeof v === 'number' ? String(v) : typeof v === 'string' ? v : '';

/** GSAP rows speak GSAP names; the others camelCase keyframe keys. */
const nameFor = (kind: Kind, prop: string) =>
	kind === 'gsap' ? prop : camel(prop);

/** The element's value now: gsap.getProperty for GSAP rows, computed style otherwise. */
export function currentValue(
	bar: Pick<Bar, 'kind' | 'targets'>,
	prop: string
): string {
	const [el] = bar.targets;
	if (!el) return '0';
	const raw =
		bar.kind === 'gsap'
			? gsapGlobal()?.getProperty(el, prop)
			: getComputedStyle(el).getPropertyValue(kebab(prop));
	const value = raw === undefined || raw === null ? '' : String(raw).trim();
	// none → inset() can't interpolate; an open inset looks the same.
	if (camel(prop) === 'clipPath' && (!value || value === 'none'))
		return 'inset(0 0 0 0)';
	return value || '0';
}

/* ── read: what the code declares ──────────────────────────────────── */

/** gsap 3.15 internals read here: the PropTween chain of a started tween. */
type Pt = {
	p?: unknown;
	s?: unknown;
	c?: unknown;
	u?: unknown;
	b?: unknown;
	e?: unknown;
	d?: unknown;
	_pt?: Pt;
	_next?: Pt;
};
type Tween = GsapAnim & {
	_initted?: boolean;
	/** A from() renders its PropTweens backwards. */
	_from?: boolean;
	_pt?: Pt;
	timeline?:
		0 | { getChildren(n?: boolean, t?: boolean, tl?: boolean): Tween[] };
};

function keyframesDeclared(vars: Record<string, unknown>): Frames {
	const out: Frames = {};
	const push = (prop: string, at: number, v: unknown) =>
		(out[prop] ??= []).push({ at, value: text(v) });
	const kf = vars.keyframes;
	if (Array.isArray(kf)) {
		// Steps run one after another, each its own duration (gsap's default 0.5s).
		const steps = kf.filter(isObject);
		const durs = steps.map(s =>
			typeof s.duration === 'number' ? s.duration : 0.5
		);
		const total = durs.reduce((a, b) => a + b, 0) || 1;
		let time = 0;
		steps.forEach((step, i) => {
			time += durs[i];
			for (const [prop, v] of Object.entries(step))
				if (!GSAP_RESERVED.has(prop)) push(prop, time / total, v);
		});
	} else if (isObject(kf))
		for (const [k, v] of Object.entries(kf)) {
			if (k === 'ease' || k === 'easeEach') continue;
			// { x: [0, 100, 50] } spreads evenly; { '40%': { x: 100 } } is explicit.
			if (Array.isArray(v))
				v.forEach((x, i) => push(k, v.length > 1 ? i / (v.length - 1) : 1, x));
			else if (isObject(v))
				for (const [prop, x] of Object.entries(v))
					if (prop !== 'ease') push(prop, parseFloat(k) / 100, x);
		}
	for (const keys of Object.values(out)) {
		keys.sort((a, b) => a.at - b.at);
		if (keys[0].at > 0) keys.unshift({ at: 0, value: '' });
	}
	return out;
}

function gsapDeclared(bar: Bar): Frames {
	const [first] = bar.keys as Tween[];
	if (!first) return {};
	const vars = codeVars(first.vars);
	const out = vars.keyframes ? keyframesDeclared(vars) : {};
	const from = isObject(vars.startAt) ? vars.startAt : null;
	for (const prop of Object.keys(vars)) {
		if (GSAP_RESERVED.has(prop) || prop in out) continue;
		const v = text(vars[prop]);
		out[prop] = vars.runBackwards
			? [
					{ at: 0, value: v },
					{ at: 1, value: '' },
				]
			: [
					{ at: 0, value: from && prop in from ? text(from[prop]) : '' },
					{ at: 1, value: v },
				];
	}
	return out;
}

function waapiDeclared(bar: Bar): Frames {
	const out: Frames = {};
	for (const key of bar.keys) {
		const effect = effectOf(key);
		if (!effect) continue;
		const mine: Frames = {};
		for (const f of codeFrames(key as Animation, effect)) {
			const at = f.offset ?? f.computedOffset;
			for (const [prop, v] of Object.entries(f))
				if (!NOT_FRAME_PROPS.has(prop) && v !== undefined && v !== null)
					(mine[prop] ??= []).push({ at, value: String(v) });
		}
		// Merged rows (Motion splits per prop): the first Animation of a prop wins.
		for (const [prop, keys] of Object.entries(mine)) out[prop] ??= keys;
	}
	for (const keys of Object.values(out)) {
		keys.sort((a, b) => a.at - b.at);
		// Implicit ends run from / to the element's own value.
		if (keys[0].at > 0) keys.unshift({ at: 0, value: '' });
		if (keys[keys.length - 1].at < 1) keys.push({ at: 1, value: '' });
	}
	return out;
}

/** The code's keys, values '' where the runtime decides. Deterministic:
    the drift guard compares these. */
export function declaredKeys(bar: Bar): Frames {
	if (bar.kind === 'track') return {};
	return bar.kind === 'gsap' ? gsapDeclared(bar) : waapiDeclared(bar);
}

/* ── read: resolved ────────────────────────────────────────────────── */

/** PropTween names for gsap's aliases. */
const PT_NAME: Record<string, string> = {
	rotate: 'rotation',
	rotateZ: 'rotation',
	rotationZ: 'rotation',
	scale: 'scaleX',
	translateX: 'x',
	translateY: 'y',
	autoAlpha: 'opacity',
	alpha: 'opacity',
};

/** The first tween that renders: the tween, or its stagger's first member. */
function firstLeaf(t: Tween): Tween {
	if (!t.timeline || t.vars.keyframes) return t;
	return t.timeline.getChildren(true, true, false)[0] ?? t;
}

/** Walks the chain and one plugin level down (CSSPlugin keeps its own). */
function findPt(first: Pt | undefined, name: string, depth = 0): Pt | null {
	const prefixed = `Webkit${name[0]?.toUpperCase()}${name.slice(1)}`;
	for (let pt = first; pt; pt = pt._next) {
		if (pt.p === name || pt.p === prefixed) return pt;
		const d = pt.d as Pt | undefined;
		if (depth < 2 && d && d !== pt && d._pt) {
			const inner = findPt(d._pt, name, depth + 1);
			if (inner) return inner;
		}
	}
	return null;
}

/** [start, end] as text: numbers with their unit, strings as recorded. */
function ptEnds(pt: Pt): [string, string] | null {
	if (typeof pt.s === 'number' && typeof pt.c === 'number') {
		const u = typeof pt.u === 'string' ? pt.u : '';
		return [`${round(pt.s)}${u}`, `${round(pt.s + pt.c)}${u}`];
	}
	if (typeof pt.b === 'string' || typeof pt.e === 'string')
		return [String(pt.b ?? ''), typeof pt.e === 'string' ? pt.e : ''];
	return null;
}

/** A GSAP prop's start or end as the started tween recorded it, else null. */
function fromTween(t: Tween, prop: string, end: boolean): string | null {
	const leaf = firstLeaf(t);
	if (!leaf._initted || leaf.vars.keyframes) return null;
	const pt = findPt(leaf._pt, PT_NAME[prop] ?? prop);
	const ends = pt && ptEnds(pt);
	if (!ends) return null;
	return ends[Number(end) ^ Number(Boolean(leaf._from))] || null;
}

/** Before the first rebuild: the code's keys, resolved (per first key). */
const ORIGINALS = new WeakMap<object, Frames>();
/** What reshape() last applied (per first key). */
const LIVE = new WeakMap<object, Shape>();

const shapedProps = (kind: Kind, shape?: Shape) =>
	new Set(
		[
			...(shape?.props?.remove ?? []),
			...Object.keys(shape?.props?.add ?? {}),
			...Object.keys(shape?.frames ?? {}),
		].map(p => nameFor(kind, p))
	);

/** The code's keys per prop, values resolved. An edited prop's live
    runtime says the edit, so its originals come from the edit
    (fromFrames) or from before the first rebuild. */
export function codeKeys(bar: Bar, edit?: Pick<Edit, 'fromFrames'>): Frames {
	const [first] = bar.keys;
	const shaped = shapedProps(bar.kind, first ? LIVE.get(first) : undefined);
	const out: Frames = {};
	for (const [prop, keys] of Object.entries(declaredKeys(bar))) {
		const saved =
			edit?.fromFrames?.[prop] ??
			(shaped.has(prop) && first ? ORIGINALS.get(first)?.[prop] : undefined);
		out[prop] =
			saved ??
			keys.map((k, i) => {
				if (k.value !== '') return k;
				const end = i > 0;
				const value =
					(bar.kind === 'gsap' && fromTween(bar.keys[0] as Tween, prop, end)) ||
					currentValue(bar, prop);
				return { at: k.at, value };
			});
	}
	return out;
}

/** The edit's prop overrides as explicit keys: the old add / remove
    folded in (an add runs from the element's value now). */
export function overrides(bar: Bar, edit?: Shape): Frames {
	const out: Frames = {};
	const props = edit?.props;
	for (const prop of props?.remove ?? []) out[nameFor(bar.kind, prop)] = [];
	for (const [prop, to] of Object.entries(props?.add ?? {}))
		out[nameFor(bar.kind, prop)] = [
			{ at: 0, value: currentValue(bar, prop) },
			{ at: 1, value: typedValue(bar.kind, prop, to) },
		];
	return { ...out, ...edit?.frames };
}

/** One lane: a prop, the keys it runs, and the code's (none when added). */
export type Lane = { prop: string; keys: Key[]; code?: Key[] };

/** The lanes a row shows: the code's props (minus removed) with their
    overrides, then added props. */
export function lanesOf(bar: Bar, frames: Frames, edit?: Edit): Lane[] {
	const code = codeKeys(bar, edit);
	const lanes: Lane[] = [];
	for (const [prop, keys] of Object.entries(code)) {
		const over = frames[prop];
		if (over && !over.length) continue;
		lanes.push({ prop, keys: over ?? keys, code: keys });
	}
	for (const [prop, keys] of Object.entries(frames))
		if (!(prop in code) && keys.length) lanes.push({ prop, keys });
	return lanes;
}

/* ── drift ─────────────────────────────────────────────────────────── */

/** The code's keys for an edited prop no longer match what the edit saw. */
export function keysDrifted(bar: Bar, from?: Frames): boolean {
	if (!from) return false;
	const declared = declaredKeys(bar);
	return Object.entries(from).some(([prop, keys]) => {
		const code = declared[prop];
		return (
			!code ||
			code.length !== keys.length ||
			code.some(
				(k, i) =>
					Math.abs(k.at - keys[i].at) > 1e-3 ||
					(k.value !== '' && !sameValue(k.value, keys[i].value))
			)
		);
	});
}

/* ── apply ─────────────────────────────────────────────────────────── */

/** Props + frames as one Spec; an end the code leaves to the runtime stays
    null while the edit keeps its value. */
function specOf(bar: Bar, shape: Shape, edit?: Pick<Edit, 'fromFrames'>) {
	const spec: Spec = {};
	if (shape.props)
		for (const [prop, keys] of Object.entries(specOfProps(shape.props)))
			spec[nameFor(bar.kind, prop)] = keys;
	const frames = Object.entries(shape.frames ?? {});
	if (!frames.length) return Object.keys(spec).length ? spec : null;
	const declared = declaredKeys(bar);
	const code = codeKeys(bar, edit);
	for (const [prop, keys] of frames) {
		const dec = declared[prop];
		const orig = code[prop];
		const natural = (k: Key, i: number) =>
			!!dec &&
			!!orig &&
			(i === 0 || i === keys.length - 1) &&
			k.at === (i === 0 ? 0 : 1) &&
			dec.at(i === 0 ? 0 : -1)?.value === '' &&
			sameValue(k.value, orig.at(i === 0 ? 0 : -1)?.value ?? '');
		spec[prop] = keys.map((k, i) => ({
			at: k.at,
			value: natural(k, i) ? null : k.value,
		}));
	}
	return spec;
}

/** The shape last applied to the row (what applyStyle merges a change into). */
export const liveShape = (bar: Pick<Bar, 'keys'>): Shape =>
	(bar.keys[0] && LIVE.get(bar.keys[0])) || {};

/** Applies props + frames live, replacing the last shape; an empty shape
    restores the code's. */
export function reshape(
	bar: Bar,
	shape: Shape,
	edit?: Pick<Edit, 'fromFrames'>
): void {
	const [first] = bar.keys;
	if (!first || !canEditProps(bar)) return;
	if (!ORIGINALS.has(first)) ORIGINALS.set(first, codeKeys(bar, edit));
	const spec = specOf(bar, shape, edit);
	// ease.ts keeps per-handle originals a rebuild would orphan: off, rebuild, on.
	const ease = spec || LIVE.has(first) ? liveEase(bar) : null;
	if (ease) applyEase(bar, null);
	applySpec(bar, spec);
	if (ease) applyEase(bar, ease);
	if (spec) LIVE.set(first, shape);
	else LIVE.delete(first);
}

/* ── copy ──────────────────────────────────────────────────────────── */

const pctOf = (at: number) => `${+(at * 100).toFixed(2)}%`;
const num = (v: number) => String(+v.toFixed(3));
const isPlain = (keys: Key[]) =>
	keys.length <= 2 && keys[0].at <= 0 && keys[keys.length - 1].at >= 1;

/** Keys of several props grouped per time: at → [prop, value][]. */
function byTime(entries: [string, Key[]][]) {
	const times = new Map<number, [string, string][]>();
	for (const [prop, keys] of entries)
		for (const k of keys) {
			const at = +k.at.toFixed(4);
			times.set(at, [...(times.get(at) ?? []), [prop, k.value]]);
		}
	return [...times].sort((a, b) => a[0] - b[0]);
}

/** One line of code for the keyed props: GSAP `y: 0, startAt: { y: 20 }`
    or `keyframes: { '0%': {…}, '40%': {…}, easeEach: 'none' }`; Motion
    `y: [20, -5, 0], transition: { y: { times: [0, 0.4, 1] } }`; CSS
    `@keyframes name { 0% {…} 40% {…} }`. `from`: the code's keys, so an
    unchanged GSAP start isn't repeated. */
export function framesLine(
	frames: Frames,
	kind: Kind,
	from?: Frames,
	name = 'name'
): string {
	const entries = Object.entries(frames);
	const removed = entries.filter(([, k]) => !k.length).map(([p]) => p);
	const keyed = entries.filter(([, k]) => k.length > 0);
	const remove =
		removed.length > 0 &&
		`remove: ${removed.map(p => (kind === 'css' ? kebab(p) : p)).join(', ')}`;
	if (kind === 'css') {
		const block = byTime(keyed)
			.map(
				([at, values]) =>
					`${pctOf(at)} { ${values.map(([p, v]) => `${kebab(p)}: ${v};`).join(' ')} }`
			)
			.join(' ');
		return [keyed.length && `@keyframes ${name} { ${block} }`, remove]
			.filter(Boolean)
			.join(' · ');
	}
	if (kind === 'gsap') {
		const plain = keyed.filter(([, k]) => isPlain(k));
		const multi = keyed.filter(([, k]) => !isPlain(k));
		const to = plain.map(
			([p, k]) => `${jsKey(p)}: ${jsValue(gsapValue(k[k.length - 1].value))}`
		);
		const starts = plain
			.filter(
				([p, k]) =>
					k.length > 1 &&
					!(from?.[p] && sameValue(from[p][0].value, k[0].value))
			)
			.map(([p, k]) => `${jsKey(p)}: ${jsValue(gsapValue(k[0].value))}`);
		const pct = byTime(multi)
			.map(
				([at, values]) =>
					`'${pctOf(at)}': { ${values.map(([p, v]) => `${jsKey(p)}: ${jsValue(gsapValue(v))}`).join(', ')} }`
			)
			.join(', ');
		return [
			...to,
			starts.length > 0 && `startAt: { ${starts.join(', ')} }`,
			multi.length > 0 && `keyframes: { ${pct}, easeEach: 'none' }`,
			remove,
		]
			.filter(Boolean)
			.join(', ');
	}
	const values = keyed.map(
		([p, k]) =>
			`${jsKey(p)}: [${k.map(v => jsValue(gsapValue(v.value))).join(', ')}]`
	);
	const timed = keyed.filter(([, k]) => !isPlain(k));
	const times = timed.map(
		([p, k]) => `${jsKey(p)}: { times: [${k.map(v => num(v.at)).join(', ')}] }`
	);
	return [
		...values,
		times.length > 0 && `transition: { ${times.join(', ')} }`,
		remove,
	]
		.filter(Boolean)
		.join(', ');
}

/** The keyed props as a Web Animations keyframe list with offsets. */
export function waapiFrames(frames: Frames): string {
	const keyed = Object.entries(frames).filter(([, k]) => k.length > 0);
	const list = byTime(keyed).map(
		([at, values]) =>
			`{ ${values.map(([p, v]) => `${jsKey(p)}: ${jsValue(v)}`).join(', ')}, offset: ${num(at)} }`
	);
	return `[${list.join(', ')}]`;
}

/* ── effects ───────────────────────────────────────────────────────── */

/** Dragged from the Tuner's Effects tab; MIME 'application/x-timeline-effect'. Keep in sync with _tuner/effects.ts. */
export const EFFECT_MIME = 'application/x-timeline-effect';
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
type Neutral = keyof EffectPayload['frames'];
type NeutralKey = { at: number; value: number | string };

/** Each neutral prop's names per engine; the first the row animates wins,
    else the first. WAAPI x / y combine into translate. */
const NAMES: Record<'gsap' | 'css', Partial<Record<Neutral, string[]>>> = {
	gsap: {
		opacity: ['opacity', 'autoAlpha', 'alpha'],
		x: ['x', 'translateX'],
		y: ['y', 'translateY'],
		scale: ['scale'],
		rotate: ['rotation', 'rotate', 'rotationZ', 'rotateZ'],
		blur: ['filter'],
		clipPath: ['clipPath'],
	},
	css: {
		opacity: ['opacity'],
		scale: ['scale'],
		rotate: ['rotate'],
		blur: ['filter'],
		clipPath: ['clipPath'],
	},
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function neutralValue(prop: Neutral, v: number | string, css: boolean) {
	if (typeof v === 'string') return v;
	if (prop === 'blur') return `blur(${v}px)`;
	if (css && prop === 'rotate') return `${v}deg`;
	return String(v);
}

const toKeys = (prop: Neutral, list: NeutralKey[], css: boolean): Key[] =>
	list
		.map(k => ({ at: clamp01(k.at), value: neutralValue(prop, k.value, css) }))
		.sort((a, b) => a.at - b.at);

/** x and y as one translate: 'Xpx Ypx' at every time either has a key. */
function translateKeys(x?: NeutralKey[], y?: NeutralKey[]): Key[] {
	const axis = (list?: NeutralKey[]) =>
		list?.length ? toKeys('x', list, false) : [{ at: 0, value: '0' }];
	const xs = axis(x);
	const ys = axis(y);
	const times = [...new Set([...xs, ...ys].map(k => k.at))].sort(
		(a, b) => a - b
	);
	const px = (keys: Key[], at: number) =>
		`${numeric(valueAt(keys, at))?.n ?? 0}px`;
	return times.map(at => ({ at, value: `${px(xs, at)} ${px(ys, at)}` }));
}

/** The Change that merges an effect into this bar: its props replace same-named ones, others are added. */
export function effectChange(bar: Bar, effect: EffectPayload): Change {
	const frames = overrides(bar, liveShape(bar));
	const present = new Set([
		...Object.keys(declaredKeys(bar)),
		...Object.keys(frames),
	]);
	const css = bar.kind !== 'gsap';
	const names = NAMES[css ? 'css' : 'gsap'];
	for (const [prop, list] of Object.entries(effect.frames) as [
		Neutral,
		NeutralKey[] | undefined,
	][]) {
		const options = names[prop];
		if (!list?.length || !options) continue;
		frames[options.find(n => present.has(n)) ?? options[0]] = toKeys(
			prop,
			list,
			css
		);
	}
	if (css && (effect.frames.x?.length || effect.frames.y?.length))
		frames.translate = translateKeys(effect.frames.x, effect.frames.y);
	const change: Change = { frames, props: null };
	if (effect.ease) change.ease = [...effect.ease] as Curve;
	if (effect.duration) change.duration = effect.duration;
	return change;
}
