/* ─────────────────────────────────────────────────────────────────────
   Props — adding, removing and re-keying animated properties live. No UI.

   A Spec is prop → keys ({ at 0..1, value }) and [] takes a prop out;
   the old edit { add: prop → "to", remove: [prop] } is one (specOfProps).
   keyframes.ts reads the keys and turns edits into specs.
   applySpec(row, spec) always rebuilds from the code's originals, kept
   in WeakMaps on first touch, so a new spec replaces the last one and
   null puts everything back exactly.
   gsap  — writes tween.vars (the nested stagger tweens' vars too: they
           are copies) and re-initialises the tween in place: revert()
           to the pre-tween state without killing, invalidate(), render
           back at the same totalTime. Two keys stay plain vars (to, plus
           startAt when the from is set); keys in between become
           percentage keyframes, easeEach none, under the tween's ease.
           gsap builds a keyframes timeline only in its constructor, so
           this file builds it (buildTimeline) and hangs it on the tween.
           A null value is the element's own: an added prop runs from it,
           a from() is spelled out as a fromTo to it. A removed prop stays
           at its pre-tween value (fromTo: before its from-state). Not
           gsap-agnostic about internals: `_ts` / `_pTime` are swapped so
           the root timeline doesn't realign a playing tween.
   waapi / css — effect.setKeyframes(): keys land on the keyframe at their
           offset, or a new one that keeps the easing / composite of the
           segment it splits; an added prop starts from its computed
           value (read with the original keyframes back in, so it is the
           value without this animation); a removed one leaves every
           keyframe. On a CSSAnimation / CSSTransition this decouples it
           from the stylesheet until reload — fine for a dev tool.
   track() rows have no handles: nothing happens.
   ──────────────────────────────────────────────────────────────────── */

import type { Bar, GsapAnim, Kind } from './capture';

export type PropsEdit = { add: Record<string, string>; remove: string[] };
/** What applyProps needs of a row; scroll rows qualify too. */
type Row = Pick<Bar, 'kind' | 'keys' | 'props'>;

export const EMPTY_PROPS: PropsEdit = { add: {}, remove: [] };

/** Common props a row may gain, with a "to" that shows at a glance. */
export const COMMON_PROPS: Record<
	'gsap' | 'css',
	{ prop: string; to: string }[]
> = {
	gsap: [
		{ prop: 'opacity', to: '0' },
		{ prop: 'x', to: '40' },
		{ prop: 'y', to: '40' },
		{ prop: 'xPercent', to: '100' },
		{ prop: 'yPercent', to: '100' },
		{ prop: 'scale', to: '1.2' },
		{ prop: 'scaleX', to: '1.2' },
		{ prop: 'scaleY', to: '1.2' },
		{ prop: 'rotate', to: '15' },
		{ prop: 'skewX', to: '10' },
		{ prop: 'filter', to: 'blur(4px)' },
		{ prop: 'clipPath', to: 'inset(0 0 100% 0)' },
		{ prop: 'color', to: '#38bdf8' },
		{ prop: 'backgroundColor', to: '#38bdf8' },
		{ prop: 'width', to: '0px' },
		{ prop: 'height', to: '0px' },
		{ prop: 'borderRadius', to: '24px' },
		{ prop: 'letterSpacing', to: '0.1em' },
	],
	css: [
		{ prop: 'opacity', to: '0' },
		{ prop: 'translate', to: '0 40px' },
		{ prop: 'scale', to: '1.2' },
		{ prop: 'rotate', to: '15deg' },
		{ prop: 'transform', to: 'translateY(40px)' },
		{ prop: 'filter', to: 'blur(4px)' },
		{ prop: 'clip-path', to: 'inset(0 0 100% 0)' },
		{ prop: 'color', to: '#38bdf8' },
		{ prop: 'background-color', to: '#38bdf8' },
		{ prop: 'border-radius', to: '24px' },
		{ prop: 'letter-spacing', to: '0.1em' },
	],
};

/** GSAP rows speak GSAP names; WAAPI, Motion and CSS rows speak CSS. */
export const propsFor = (kind: Kind) =>
	kind === 'track' ? [] : COMMON_PROPS[kind === 'gsap' ? 'gsap' : 'css'];

/* ── names and values ──────────────────────────────────────────────── */

export const splitProps = (props: string) => props.split(/\s+/).filter(Boolean);

export const isEmptyProps = (edit: PropsEdit) =>
	!Object.keys(edit.add).length && !edit.remove.length;

/** clip-path → clipPath (keyframe keys); custom properties stay as written. */
export const camel = (prop: string) =>
	prop.startsWith('--')
		? prop
		: prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
/** clipPath → clip-path (getComputedStyle). */
export const kebab = (prop: string) =>
	prop.startsWith('--')
		? prop
		: prop.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

/** Same property, whichever spelling: clip-path and clipPath. */
export const sameProp = (a: string, b: string) => camel(a) === camel(b);

/** The common props a row doesn't have yet. */
export const missingProps = (kind: Kind, present: string[]) =>
	propsFor(kind).filter(c => !present.some(p => sameProp(p, c.prop)));

const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
/** A bare number on a CSS prop that needs a unit. */
const CSS_UNIT: Record<string, string> = {
	rotate: 'deg',
	translate: 'px',
	borderRadius: 'px',
	letterSpacing: 'px',
	width: 'px',
	height: 'px',
};

/** "15" → 15 for GSAP; anything else as typed (units, '+=', colours). */
export const gsapValue = (to: string): number | string =>
	NUMBER.test(to.trim()) ? Number(to) : to.trim();

/** A typed value as a keyframe value: rotate 15 → '15deg'. */
export function cssValue(prop: string, to: string): string {
	const v = to.trim();
	const unit = CSS_UNIT[camel(prop)];
	return unit && NUMBER.test(v) ? `${v}${unit}` : v;
}

/** A typed value as the row's runtime takes it: GSAP as typed, CSS with its unit. */
export const typedValue = (kind: Kind, prop: string, to: string) =>
	kind === 'gsap' ? to.trim() : cssValue(prop, to);

/* ── handles ───────────────────────────────────────────────────────── */

/** The gsap surface this file touches beyond capture's GsapAnim. */
type Tween = GsapAnim & {
	invalidate(): unknown;
	render(totalTime: number, suppressEvents?: boolean, force?: boolean): unknown;
	revert(config?: { suppressEvents?: boolean; kill?: boolean }): unknown;
	/** The nested timeline a stagger builds: one tween per target. */
	timeline?:
		| 0
		| {
				getChildren(
					nested?: boolean,
					tweens?: boolean,
					timelines?: boolean
				): Tween[];
		  };
	_ts: number;
	_pTime?: number;
	_initted?: boolean;
};

const isAnimation = (key: object): key is Animation =>
	typeof Animation !== 'undefined' && key instanceof Animation;

export const effectOf = (key: object) =>
	isAnimation(key) && key.effect instanceof KeyframeEffect ? key.effect : null;

const isTransition = (key: object) =>
	typeof CSSTransition !== 'undefined' && key instanceof CSSTransition;

/* ── originals ─────────────────────────────────────────────────────── */

/** The row's props string before this file first touched a key. */
const BASE = new WeakMap<object, string>();
/** A vars object as the code wrote it (shallow). */
const VARS = new WeakMap<object, Record<string, unknown>>();
/** An Animation's keyframes as the code wrote them. */
const FRAMES = new WeakMap<Animation, ComputedKeyframe[]>();

/** The row's original props string: identity stays put after a live add. */
export function baseProps(row: Row): string {
	const [first] = row.keys;
	return (first && BASE.get(first)) ?? row.props;
}

/** A vars object as the code wrote it, whatever applySpec did since. */
export const codeVars = (vars: Record<string, unknown>) =>
	VARS.get(vars) ?? vars;

/** An Animation's keyframes as the code wrote them, whatever applySpec did since. */
export const codeFrames = (a: Animation, effect: KeyframeEffect) =>
	FRAMES.get(a) ?? effect.getKeyframes();

function originalFrames(a: Animation, effect: KeyframeEffect) {
	const saved = FRAMES.get(a);
	if (saved) return saved;
	const frames = effect.getKeyframes();
	FRAMES.set(a, frames);
	return frames;
}

export const NOT_FRAME_PROPS = new Set([
	'offset',
	'computedOffset',
	'easing',
	'composite',
]);

/** The props the code animates: vars keys for GSAP, keyframe keys otherwise
    (a CSS animation's row is named after @keyframes, not its props). */
export function realProps(row: Row): string[] {
	if (row.kind === 'track') return [];
	if (row.kind === 'gsap') return splitProps(baseProps(row));
	const keys = row.keys.flatMap(key => {
		const effect = effectOf(key);
		if (!effect) return [];
		const frames = FRAMES.get(key as Animation) ?? effect.getKeyframes();
		return frames.flatMap(f => Object.keys(f));
	});
	return [...new Set(keys)].filter(k => !NOT_FRAME_PROPS.has(k));
}

/* ── what can be edited ────────────────────────────────────────────── */

/** The code's props live inside GSAP keyframes: readable (keyframes.ts),
    not rewritable here. Keyframes this file wrote don't count. */
const hasKeyframes = (key: object) => {
	const vars = (key as Partial<GsapAnim>).vars;
	return Boolean(vars && codeVars(vars).keyframes);
};

/** Live handles of a supported shape: tweens without keyframes, KeyframeEffects. */
export function canEditProps(row: Row): boolean {
	if (row.kind === 'track' || !row.keys.length) return false;
	if (row.kind === 'gsap') return !row.keys.some(hasKeyframes);
	return row.keys.every(k => effectOf(k) !== null);
}

/** Why an original prop can't be unticked live, or null when it can. */
export function removeBlock(row: Row, prop: string): string | null {
	if (!canEditProps(row)) return 'Not editable live';
	if (row.kind === 'css' && row.keys.some(isTransition))
		return `A transition animates the change of ${prop} itself — edit the CSS`;
	return null;
}

export const canRemoveProp = (row: Row, prop: string) =>
	removeBlock(row, prop) === null;

/* ── apply: the spec ───────────────────────────────────────────────── */

/** One key as applySpec runs it; value null is the element's own value
    (an added prop's start, a from()'s natural end). */
export type SpecKey = { at: number; value: string | null };
/** Per prop, its keys in time order; [] takes the prop out. */
export type Spec = Record<string, SpecKey[]>;

/** The add / remove edit as a spec: an added prop runs from the element's
    own value to "to". */
export function specOfProps(edit: PropsEdit): Spec {
	const spec: Spec = {};
	for (const prop of edit.remove) spec[prop] = [];
	for (const [prop, to] of Object.entries(edit.add))
		spec[prop] = [
			{ at: 0, value: null },
			{ at: 1, value: to },
		];
	return spec;
}

/** A spec runs as plain vars (to, startAt) unless it needs keys in between. */
const isPlain = (keys: SpecKey[]) =>
	keys.length <= 2 &&
	(keys.length < 2 || (keys[0].at <= 0 && keys[keys.length - 1].at >= 1));

/* ── apply: gsap ───────────────────────────────────────────────────── */

/** The slice of the global gsap this file needs to build keyframes. */
type Nested = {
	kill(): unknown;
	to(targets: unknown, vars: object, position?: number): unknown;
	duration(): number;
	render(time: number, suppressEvents?: boolean, force?: boolean): unknown;
	getChildren(
		nested?: boolean,
		tweens?: boolean,
		timelines?: boolean
	): { _start: number; _act?: number | boolean }[];
	parent: unknown;
	_dp: unknown;
	_start: number;
	_ease: (p: number) => number;
};
type GsapGlobal = {
	core: { Timeline: new (vars: object) => Nested };
	parseEase(ease: unknown): (p: number) => number;
	defaults(): { ease?: unknown };
	getProperty(target: object, prop: string): unknown;
};

let given: GsapGlobal | undefined;
/** The gsap the Timeline was handed; an ES-module gsap never reaches window. */
export const provideGsap = (gsap: unknown) => {
	if (gsap) given = gsap as GsapGlobal;
};

/** The page's gsap: the one handed over, else window's; ease.ts reads it too. */
export const gsapGlobal = () =>
	given ?? (globalThis as unknown as { gsap?: GsapGlobal }).gsap;

/** Vars keys that aren't animated props. */
export const GSAP_RESERVED = new Set([
	...'duration delay ease easeReverse yoyoEase stagger repeat repeatDelay repeatRefresh yoyo id paused reversed overwrite immediateRender lazy scrollTrigger data defaults startAt runBackwards inherit callbackScope keyframes parent autoRevert stringFilter css modifiers snap onInterrupt'.split(
		' '
	),
	...['Start', 'Update', 'Complete', 'Repeat', 'ReverseComplete'].flatMap(e => [
		`on${e}`,
		`on${e}Params`,
	]),
]);

/** Nested timelines built here for percentage keyframes. */
const MINE = new WeakSet<object>();

/** The tween itself (also when it runs keyframes built here), or the
    per-target tweens of its stagger (gsap keeps `timeline` at 0 on a plain tween). */
const leavesOf = (t: Tween): Tween[] =>
	t.timeline && !MINE.has(t.timeline)
		? t.timeline.getChildren(true, true, false)
		: [t];

/** The element's own value, read while the tween is reverted. */
function ownOf(leaf: Tween) {
	const [target] = leaf.targets?.() ?? [];
	const cache = new Map<string, string>();
	return (prop: string) => {
		if (!cache.has(prop)) {
			const v =
				target && typeof target === 'object'
					? gsapGlobal()?.getProperty(target, prop)
					: undefined;
			cache.set(prop, v === undefined || v === null ? '0' : String(v));
		}
		return cache.get(prop) as string;
	};
}

const isObject = (v: unknown): v is Record<string, unknown> =>
	!!v && typeof v === 'object';

/** `{ '0%': { y: 20 }, '40%': { y: -5 }, '100%': { y: 0 }, easeEach: 'none' }`. */
function percentKeyframes(multi: Spec) {
	const out: Record<string, Record<string, unknown> | string> = {};
	for (const [prop, keys] of Object.entries(multi))
		for (const k of keys) {
			if (k.value === null) continue;
			const at = `${+(k.at * 100).toFixed(2)}%`;
			out[at] = { ...(out[at] as object), [prop]: gsapValue(k.value) };
		}
	out.easeEach = 'none';
	return out;
}

/** Back to the code's vars, then the spec on top. Returns the props that
    need keys in between (percentage keyframes); `leaf` is false for a
    stagger's own vars, which gsap doesn't parse. */
function writeVars(
	vars: Record<string, unknown>,
	spec: Spec | null,
	own: (prop: string) => string,
	leaf: boolean
): Spec {
	if (!VARS.has(vars)) VARS.set(vars, { ...vars });
	const original = VARS.get(vars) as Record<string, unknown>;
	for (const k of Object.keys(vars)) delete vars[k];
	Object.assign(vars, original);
	const multi: Spec = {};
	if (!spec) return multi;
	// fromTo keeps its from-values in startAt, shared by the stagger's copies.
	const startAt = isObject(vars.startAt) ? { ...vars.startAt } : {};
	// A from() runs every prop backwards: spelled out as a fromTo, props can differ.
	if (vars.runBackwards) {
		for (const prop of Object.keys(original)) {
			if (GSAP_RESERVED.has(prop) || prop in spec) continue;
			startAt[prop] = vars[prop];
			vars[prop] = gsapValue(own(prop));
		}
		delete vars.runBackwards;
	}
	for (const [prop, keys] of Object.entries(spec)) {
		delete vars[prop];
		delete startAt[prop];
		if (!keys.length) continue;
		if (!isPlain(keys)) {
			multi[prop] = keys;
			// Also as startAt: an unstarted fromTo shows it, like the code did.
			if (keys[0].at <= 0 && keys[0].value !== null)
				startAt[prop] = gsapValue(keys[0].value);
			continue;
		}
		const first = keys[0];
		const last = keys[keys.length - 1];
		vars[prop] = gsapValue(last.value ?? own(prop));
		if (keys.length > 1 && first.value !== null)
			startAt[prop] = gsapValue(first.value);
	}
	if (Object.keys(startAt).length) vars.startAt = startAt;
	else delete vars.startAt;
	if (leaf && Object.keys(multi).length) {
		vars.keyframes = percentKeyframes(multi);
		// With keyframes and no ease gsap runs the tween's own props linear.
		vars.ease ??= gsapGlobal()?.defaults().ease ?? 'power1.out';
	}
	return multi;
}

/** The nested timeline gsap builds for percentage keyframes, built here
    (gsap only builds it in the constructor): one tween per segment,
    easeEach none, the whole run eased by the tween's ease. */
function buildTimeline(
	leaf: Tween,
	multi: Spec,
	own: (prop: string) => string
): Nested | 0 {
	const g = gsapGlobal();
	if (!g) return 0;
	const targets = leaf.targets?.() ?? [];
	// Nested tweens read their targets list off a 'nested' parent's vars.
	const tl = new g.core.Timeline({
		data: 'nested',
		defaults: { ease: 'none' },
		targets,
	});
	tl.kill();
	tl.parent = tl._dp = leaf;
	tl._start = 0;
	tl._ease = g.parseEase(leaf.vars.ease ?? g.defaults().ease ?? 'power1.out');
	const dur = leaf.duration();
	for (const [prop, keys] of Object.entries(multi)) {
		let time = 0;
		keys.forEach((k, i) => {
			const d = (k.at - (i ? keys[i - 1].at : 0)) * dur;
			// A null start: the first segment runs from the element's own value.
			if (k.value !== null || i > 0)
				tl.to(
					targets,
					{
						[prop]: gsapValue(k.value ?? own(prop)),
						duration: d,
						ease: 'none',
						overwrite: false,
						immediateRender: false,
					},
					time
				);
			time += d;
		});
	}
	if (tl.duration() < dur)
		tl.to({}, { duration: dur - tl.duration() }, tl.duration());
	// A forced render (an ease swap, a rebuild) also renders segments still
	// flagged active from an earlier pass, at their negative time: their
	// start would overwrite the current value. Not started is not active.
	const render = tl.render.bind(tl);
	tl.render = (time, suppressEvents, force) => {
		if (force && time >= 0)
			for (const seg of tl.getChildren(false, true, false))
				if (seg._start > time) seg._act = 0;
		return render(time, suppressEvents, force);
	};
	MINE.add(tl);
	return tl;
}

/** A fromTo / from() shows its from-state before it starts. */
const rendersEarly = (t: Tween) =>
	Boolean(t.vars.immediateRender && (t.vars.startAt || t.vars.runBackwards));

function applyGsap(t: Tween, spec: Spec | null) {
	if (!spec && !VARS.has(t.vars)) return;
	const time = t.totalTime();
	const { _ts: ts, _pTime: pTime } = t;
	// At 0 a playing child of the root would realign its start on totalTime().
	t._ts = 0;
	t.revert({ suppressEvents: true, kill: false });
	const leaves = leavesOf(t);
	const multis = new Map<Tween, Spec>();
	const owns = new Map(leaves.map(leaf => [leaf, ownOf(leaf)]));
	for (const leaf of leaves)
		multis.set(
			leaf,
			writeVars(leaf.vars, spec, owns.get(leaf) as (p: string) => string, true)
		);
	if (!leaves.includes(t))
		writeVars(t.vars, spec, ownOf(leaves[0] ?? t), false);
	t.invalidate();
	for (const leaf of leaves) {
		const multi = multis.get(leaf) ?? {};
		if (Object.keys(multi).length)
			leaf.timeline = buildTimeline(
				leaf,
				multi,
				owns.get(leaf) as (p: string) => string
			) as Tween['timeline'];
		else if (leaf.timeline && MINE.has(leaf.timeline)) leaf.timeline = 0;
	}
	if (time > 0) t.render(time, true, true);
	// gsap inits keyframe segments in order only when a tween starts at 0;
	// rebuilt mid-run, a backward render would init later ones early with
	// a wrong start. Run each started leaf's keys to the end once, then back.
	const keyed = leaves.filter(
		leaf => leaf._initted && leaf.timeline && MINE.has(leaf.timeline)
	);
	for (const leaf of keyed)
		(leaf.timeline as unknown as Nested).render(
			(leaf.timeline as unknown as Nested).duration(),
			true,
			true
		);
	if (keyed.length) t.render(time, true, true);
	// Unreached stagger members get their from-state back now, not on arrival.
	for (const leaf of leaves)
		if (leaf.totalTime() === 0 && rendersEarly(leaf))
			leaf.render(0, true, true);
	t._ts = ts;
	t._pTime = pTime;
}

/* ── apply: waapi / css ────────────────────────────────────────────── */

const offsetOf = (f: ComputedKeyframe) => f.offset ?? f.computedOffset;

/** Settable copies: computedOffset dropped, every offset pinned so spacing holds. */
const settable = (frames: ComputedKeyframe[]): Keyframe[] =>
	frames.map(({ computedOffset, ...f }) => ({
		...f,
		offset: f.offset ?? computedOffset,
	}));

const framePropsOf = (frames: ComputedKeyframe[]) =>
	new Set(
		frames.flatMap(f => Object.keys(f)).filter(k => !NOT_FRAME_PROPS.has(k))
	);

/** Where an added prop starts: its value without this animation's say. */
function startValue(el: Element, prop: string) {
	const value = getComputedStyle(el).getPropertyValue(kebab(prop));
	// none → inset() can't interpolate; an open inset looks the same.
	if (camel(prop) === 'clipPath' && (!value || value === 'none'))
		return 'inset(0 0 0 0)';
	return value;
}

/** A new keyframe keeps the easing and composite of the segment it splits. */
function inherited(original: ComputedKeyframe[], at: number): Keyframe {
	const before =
		original.filter(f => offsetOf(f) <= at + 1e-6).at(-1) ?? original[0];
	const frame: Keyframe = {};
	if (before?.easing) frame.easing = before.easing;
	if (before?.composite) frame.composite = before.composite;
	return frame;
}

function applyWaapi(row: Row, spec: Spec | null) {
	const animations = row.keys.filter(k => effectOf(k)) as Animation[];
	// Where each prop lives: the Animations animating it, else (added) the
	// first per element (Motion splits rows).
	const homes = new Map<string, Set<Animation>>();
	if (spec) {
		const firsts = new Map<Element, Animation>();
		for (const a of animations) {
			const el = effectOf(a)?.target;
			if (el && !firsts.has(el)) firsts.set(el, a);
		}
		for (const prop of Object.keys(spec)) {
			const p = camel(prop);
			const own = animations.filter(a =>
				framePropsOf(originalFrames(a, effectOf(a) as KeyframeEffect)).has(p)
			);
			homes.set(p, new Set(own.length ? own : firsts.values()));
		}
	}
	for (const a of animations) {
		const effect = effectOf(a) as KeyframeEffect;
		if (!spec && !FRAMES.has(a)) continue;
		const original = originalFrames(a, effect);
		effect.setKeyframes(settable(original));
		if (!spec) continue;
		const mine = framePropsOf(original);
		const strip = new Set(Object.keys(spec).map(camel));
		const frames: Keyframe[] = settable(original).map(f =>
			Object.fromEntries(Object.entries(f).filter(([k]) => !strip.has(k)))
		);
		const el = effect.target;
		for (const [prop, keys] of Object.entries(spec)) {
			const p = camel(prop);
			if (!homes.get(p)?.has(a)) continue;
			for (const k of keys) {
				// Null: implicit on an original prop, the element's own on an added one.
				if (k.value === null && mine.has(p)) continue;
				const value = cssValue(p, k.value ?? (el ? startValue(el, p) : ''));
				const at = frames.find(f => Math.abs((f.offset ?? 0) - k.at) < 1e-6);
				if (at) at[p] = value;
				else
					frames.push({
						...inherited(original, k.at),
						offset: k.at,
						[p]: value,
					});
			}
		}
		frames.sort((x, y) => (x.offset ?? 0) - (y.offset ?? 0));
		effect.setKeyframes(frames);
	}
}

/* ── apply ─────────────────────────────────────────────────────────── */

/** Applies `spec` live to every animation behind the row, rebuilt from
    the code's originals; null (or empty) restores them exactly. */
export function applySpec(row: Row, spec: Spec | null): void {
	if (!canEditProps(row)) return;
	for (const key of row.keys) if (!BASE.has(key)) BASE.set(key, row.props);
	const next = spec && Object.keys(spec).length ? spec : null;
	if (row.kind === 'gsap')
		for (const key of row.keys) applyGsap(key as Tween, next);
	else applyWaapi(row, next);
}

/** The add / remove edit, live (applySpec underneath). */
export function applyProps(row: Row, edit: PropsEdit | null): void {
	applySpec(row, edit && !isEmptyProps(edit) ? specOfProps(edit) : null);
}

/* ── copy ──────────────────────────────────────────────────────────── */

const IDENT = /^[A-Za-z_$][\w$]*$/;
export const jsKey = (prop: string) => (IDENT.test(prop) ? prop : `'${prop}'`);
export const jsValue = (v: string | number) =>
	typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "\\'")}'`;

/** One line of code-speak for an LLM: GSAP `add: rotate: 15 · remove: y`,
    Motion / WAAPI `add: rotate: [current, '15deg']`, CSS
    `@keyframes: add rotate → 15deg · remove opacity`. */
export function propsLine(edit: PropsEdit, kind: Kind): string {
	const adds = Object.entries(edit.add);
	if (kind === 'css') {
		const parts = [
			...adds.map(([p, to]) => `add ${kebab(p)} → ${cssValue(p, to)}`),
			...edit.remove.map(p => `remove ${kebab(p)}`),
		];
		return parts.length ? `@keyframes: ${parts.join(' · ')}` : '';
	}
	const add = adds
		.map(([p, to]) =>
			kind === 'gsap'
				? `${jsKey(p)}: ${jsValue(gsapValue(to))}`
				: `${jsKey(camel(p))}: [current, ${jsValue(gsapValue(cssValue(p, to)))}]`
		)
		.join(', ');
	const remove = edit.remove.join(', ');
	return [add && `add: ${add}`, remove && `remove: ${remove}`]
		.filter(Boolean)
		.join(' · ');
}
