/* ─────────────────────────────────────────────────────────────────────
   Edit — retiming and restyling a row from the panel. No UI here.

   drag    — px → ms on the panel's axis, snapped to 50 ms (Shift: free).
   apply   — writes delay / duration into the live animations behind a
             row: GSAP tweens (delay(), duration(), timeScale-aware) and
             WAAPI / CSS (effect.updateTiming(), playbackRate-aware).
             A group moves by a delta, so stagger spacing survives.
             Ease, props and per-prop keys apply through applyStyle
             (ease.ts, keyframes.ts → props.ts).
   persist — edits per route in localStorage (timeline:edits:<path>),
             keyed by kind|name|props|count (the code's props, not the
             live ones) and re-applied when the same
             animation is seen again (reload, replay, rebuild). Matching
             is by name: a renamed element loses its edit. Drift guard:
             if the code's own timing, ease or keys (of an edited prop)
             no longer equal the stored originals, the code changed and
             the edit is dropped. A New animation (added.ts) is keyed
             new|<id> instead, so a rename never loses it.
   copy    — paste-ready lines and a Markdown report an LLM can apply;
             New animations are left to added.ts's own section.
   All times in ms, as the panel shows them.
   ──────────────────────────────────────────────────────────────────── */

import { useSyncExternalStore } from 'react';
import type { Bar, GsapAnim } from './capture';
import {
	applyEase,
	baseEase,
	easeLine,
	presetName,
	toCurve,
	type Curve,
} from './ease';
import {
	codeKeys,
	framesLine,
	keysDrifted,
	liveShape,
	reshape,
	sameKeys,
	waapiFrames,
	type Frames,
	type Key,
} from './keyframes';
import { baseProps, isEmptyProps, propsLine, type PropsEdit } from './props';

export type { Key };

export type Timing = { delay: number; duration: number };
/** The code's values as captured (from*) and the edited ones. */
export type Edit = {
	fromDelay: number;
	fromDuration: number;
	delay: number;
	duration: number;
	/** The code's ease string and the curve that replaces it. */
	fromEase?: string;
	ease?: Curve;
	/** Add / remove (older edits); the lanes fold it into frames. */
	props?: PropsEdit;
	/** Per prop, the keys that replace the code's: only props that differ;
	    [] removes a prop, one the code lacks is added. */
	frames?: Frames;
	/** The code's keys of each prop in frames, as the edit saw them. */
	fromFrames?: Frames;
};
/** One edit gesture: any of timing, ease (null = back to the code's),
    props, frames (null = the code's keys). */
export type Change = Partial<Timing> & {
	ease?: Curve | null;
	props?: PropsEdit | null;
	frames?: Frames | null;
};
export type Edits = Record<string, Edit>;

export const SNAP_MS = 50;
export const MIN_DURATION_MS = 50;
/** Values this close count as equal (rounding in the runtimes). */
const SAME_MS = 1;

/* ── identity ──────────────────────────────────────────────────────── */

/** Identity prefix of a New animation's edit. */
export const NEW_KEY = 'new|';

/** Stable across reloads; a staggered group is one identity. Scroll rows
    have one too (names key on it). */
export const identity = (
	b: Pick<Bar, 'kind' | 'name' | 'props' | 'count' | 'keys' | 'added'>
) =>
	b.added
		? `${NEW_KEY}${b.added}`
		: `${b.kind}|${b.name}|${baseProps(b)}|${b.count}`;

/** track() rows are read-only; a row needs live handles to retime. */
export const editable = (b: Bar) => b.kind !== 'track' && b.keys.length > 0;

const same = (a: number, b: number) => Math.abs(a - b) <= SAME_MS;

/** The code moved since the edit was saved. */
export const drifted = (b: Bar, e: Edit) =>
	!same(b.delay, e.fromDelay) ||
	!same(b.duration, e.fromDuration) ||
	(e.fromEase !== undefined && baseEase(b) !== e.fromEase) ||
	keysDrifted(b, e.fromFrames);

const sameCurve = (a: Curve, b: Curve | null) =>
	!!b && a.every((v, i) => Math.abs(v - b[i]) < 0.001);

/** The edit to store after a gesture, or null when everything lands back
    on the code's values. `from`: the timing before the gesture (a live
    drag has already moved the bar). */
export function nextEdit(
	bar: Bar,
	change: Change,
	prev?: Edit,
	from: Timing = { delay: bar.delay, duration: bar.duration }
): Edit | null {
	const next: Edit = {
		fromDelay: prev?.fromDelay ?? from.delay,
		fromDuration: prev?.fromDuration ?? from.duration,
		delay: change.delay ?? prev?.delay ?? from.delay,
		duration: change.duration ?? prev?.duration ?? from.duration,
		fromEase: prev?.fromEase,
		ease: prev?.ease,
		props: prev?.props,
		frames: prev?.frames,
		fromFrames: prev?.fromFrames,
	};
	if ('ease' in change) {
		next.fromEase ??= baseEase(bar);
		next.ease = change.ease ?? undefined;
		if (next.ease && sameCurve(next.ease, toCurve(next.fromEase)))
			next.ease = undefined;
		if (!next.ease) next.fromEase = undefined;
	}
	if ('props' in change)
		next.props =
			change.props && !isEmptyProps(change.props) ? change.props : undefined;
	if ('frames' in change) {
		const code = codeKeys(bar, prev);
		const frames: Frames = {};
		const from: Frames = {};
		for (const [prop, keys] of Object.entries(change.frames ?? {})) {
			const orig = code[prop];
			// Back on the code's keys (or an added prop taken out): nothing to keep.
			if (orig ? sameKeys(keys, orig) : !keys.length) continue;
			frames[prop] = keys;
			if (orig) from[prop] = prev?.fromFrames?.[prop] ?? orig;
		}
		next.frames = Object.keys(frames).length ? frames : undefined;
		next.fromFrames = Object.keys(from).length ? from : undefined;
	}
	const timed =
		!same(next.delay, next.fromDelay) ||
		!same(next.duration, next.fromDuration);
	if (!timed && !next.ease && !next.props && !next.frames) return null;
	return JSON.parse(JSON.stringify(next)) as Edit;
}

/* ── drag maths ────────────────────────────────────────────────────── */

export type DragMode = 'delay' | 'duration';

/** Body drag moves the delay; edge drag stretches one iteration. */
export function dragTo(
	mode: DragMode,
	from: Timing,
	deltaMs: number,
	iterations: number,
	free: boolean
): Timing {
	const snap = (v: number) => (free ? v : Math.round(v / SNAP_MS) * SNAP_MS);
	if (mode === 'delay')
		return { ...from, delay: Math.max(0, snap(from.delay + deltaMs)) };
	const reps = Number.isFinite(iterations) ? iterations : 1;
	return {
		...from,
		duration: Math.max(MIN_DURATION_MS, snap(from.duration + deltaMs / reps)),
	};
}

const sec2 = (ms: number) => (ms / 1000).toFixed(2);
export const dragLabel = (t: Timing) =>
	`delay ${sec2(t.delay)}s · dur ${sec2(t.duration)}s`;

/* ── apply to the runtime ──────────────────────────────────────────── */

/** Mirrors capture: the tween's timeScale times its ancestors'. */
function scaleOf(t: GsapAnim) {
	let scale = t.timeScale();
	for (let p = t.parent; p?.parent; p = p.parent) scale *= p.timeScale();
	return scale;
}

function delayOf(key: object): number {
	if (key instanceof Animation) {
		const effect = key.effect;
		const delay =
			effect instanceof KeyframeEffect ? effect.getTiming().delay : 0;
		return (delay ?? 0) / (key.playbackRate || 1);
	}
	const t = key as GsapAnim;
	return (t.delay() / scaleOf(t)) * 1000;
}

function retimeGsap(t: GsapAnim, shift: number, duration: number) {
	const scale = scaleOf(t);
	const before = t.delay();
	const delay = Math.max(0, before + (shift / 1000) * scale);
	const start = t.startTime();
	t.delay(delay);
	// delay() only moves a tween whose parent has smoothChildTiming (the root).
	if (t.parent && !t.parent.smoothChildTiming)
		t.startTime(start + delay - before);
	// A staggered tween scales its whole group: unit durations and stagger.
	t.duration((duration / 1000) * scale);
}

function retimeWaapi(a: Animation, shift: number, duration: number) {
	const effect = a.effect;
	if (!(effect instanceof KeyframeEffect)) return;
	const rate = a.playbackRate || 1;
	const delay = effect.getTiming().delay ?? 0;
	effect.updateTiming({
		delay: Math.max(0, delay + shift * rate),
		duration: duration * rate,
	});
}

/** Retimes every animation behind the row; returns the delay shift (ms)
    so capture can move the bars. The first member's delay is the row's. */
export function applyTiming(bar: Bar, to: Timing): number {
	const [first] = bar.keys;
	if (!first || !editable(bar)) return 0;
	const shift = to.delay - delayOf(first);
	for (const key of bar.keys)
		if (key instanceof Animation) retimeWaapi(key, shift, to.duration);
		else retimeGsap(key as GsapAnim, shift, to.duration);
	return shift;
}

/** Ease, props and keys, live (timing goes through applyTiming, which
    capture needs to hear about). Only what the edit holds, or `clear` to
    put the code's back. Keys first: a rebuild lifts the ease off and on. */
export function applyLooks(bar: Bar, edit: Edit | undefined, clear?: Edit) {
	if (edit?.props || edit?.frames || clear?.props || clear?.frames)
		reshape(bar, { props: edit?.props, frames: edit?.frames }, edit);
	if (edit?.ease || clear?.ease) applyEase(bar, edit?.ease ?? null);
}

/** One gesture's ease / props / keys, live; what the change leaves out
    stays as applied. Timing fields are applyTiming's. */
export function applyStyle(bar: Bar, change: Change): void {
	if ('props' in change || 'frames' in change) {
		const live = liveShape(bar);
		reshape(bar, {
			props: 'props' in change ? change.props : live.props,
			frames: 'frames' in change ? change.frames : live.frames,
		});
	}
	if ('ease' in change) applyEase(bar, change.ease ?? null);
}

/* ── persistence (per route, per viewer) ───────────────────────────── */

const EVENT = 'timeline:edits';
const EMPTY: Edits = {};
const memory = new Map<string, string>();
let cache = { raw: '{}', edits: EMPTY };

const storageKey = () => `timeline:edits:${location.pathname}`;

function readRaw(): string {
	try {
		return localStorage.getItem(storageKey()) ?? '{}';
	} catch {
		return memory.get(storageKey()) ?? '{}';
	}
}

/** Parsed once per change, so the snapshot stays referentially stable. */
export function readEdits(): Edits {
	const raw = readRaw();
	if (raw === cache.raw) return cache.edits;
	try {
		const parsed: unknown = JSON.parse(raw);
		cache = {
			raw,
			edits: parsed && typeof parsed === 'object' ? (parsed as Edits) : EMPTY,
		};
	} catch {
		cache = { raw, edits: EMPTY };
	}
	return cache.edits;
}

function writeEdits(edits: Edits) {
	const raw = JSON.stringify(edits);
	memory.set(storageKey(), raw);
	try {
		if (Object.keys(edits).length) localStorage.setItem(storageKey(), raw);
		else localStorage.removeItem(storageKey());
	} catch (e) {
		console.warn('timeline: localStorage unavailable, edits not kept', e);
	}
	dispatchEvent(new Event(EVENT));
}

/** Store or (null) drop one row's edit. */
export function saveEdit(key: string, edit: Edit | null) {
	const next = { ...readEdits() };
	if (edit) next[key] = edit;
	else delete next[key];
	writeEdits(next);
}

export const clearEdits = () => writeEdits({});

function subscribe(onChange: () => void) {
	addEventListener(EVENT, onChange);
	return () => removeEventListener(EVENT, onChange);
}

export const useEdits = () =>
	useSyncExternalStore(subscribe, readEdits, () => EMPTY);

/* ── copy ──────────────────────────────────────────────────────────── */

const sec = (ms: number) => String(+(ms / 1000).toFixed(3));
const msText = (ms: number) => `${Math.round(ms)}ms`;

/** A staggered GSAP tween's per-unit duration and stagger, as written in code. */
function staggerOf(bar: Bar) {
	const [first] = bar.keys;
	if (bar.kind !== 'gsap' || bar.count < 2 || !first) return null;
	const { duration, stagger } = (first as GsapAnim).vars;
	const each =
		typeof stagger === 'number'
			? stagger
			: stagger && typeof stagger === 'object' && 'each' in stagger
				? Number(stagger.each)
				: null;
	if (!each) return null;
	return { unit: typeof duration === 'number' ? duration : 0.5, each };
}

const isTransition = (bar?: Bar) =>
	typeof CSSTransition !== 'undefined' && bar?.keys[0] instanceof CSSTransition;

/** One paste-ready line with only the changed values: GSAP / Motion
    `delay: 0.3, duration: 1.2`; CSS `animation-delay: 300ms; …`. */
export function pasteLine(edit: Edit, kind: Bar['kind'], bar?: Bar): string {
	const delay = !same(edit.delay, edit.fromDelay);
	const duration = !same(edit.duration, edit.fromDuration);
	const props = edit.props && propsLine(edit.props, kind);
	const frames =
		edit.frames &&
		framesLine(edit.frames, kind, edit.fromFrames, bar?.props ?? 'name');
	// Last: the GSAP / Motion ease line may end in a // comment.
	const ease = edit.ease && easeLine(edit.ease, kind);
	if (kind === 'css') {
		const prop = isTransition(bar) ? 'transition' : 'animation';
		return [
			delay && `${prop}-delay: ${msText(edit.delay)};`,
			duration && `${prop}-duration: ${msText(edit.duration)};`,
			ease && `${prop}-${ease}`,
			props,
			frames,
		]
			.filter(Boolean)
			.join(' ');
	}
	const group = bar && duration ? staggerOf(bar) : null;
	// GSAP stretches a staggered group as a whole: unit and stagger scale together.
	const k = edit.duration / edit.fromDuration;
	return [
		delay && `delay: ${sec(edit.delay)}`,
		duration &&
			(group
				? `duration: ${+(group.unit * k).toFixed(3)}, stagger: ${+(group.each * k).toFixed(3)}`
				: `duration: ${sec(edit.duration)}`),
		props,
		frames,
		ease,
	]
		.filter(Boolean)
		.join(', ');
}

/** `y 20 → 0 ⇒ 20 → -5 @40% → 0`, `+ rotate 0 → 15`, `− opacity`. */
function keysWords(frames: Frames, from?: Frames) {
	const run = (keys: Key[]) =>
		keys
			.map((k, i) =>
				i === 0 || i === keys.length - 1
					? k.value
					: `${k.value} @${Math.round(k.at * 100)}%`
			)
			.join(' → ');
	return Object.entries(frames)
		.map(([prop, keys]) => {
			if (!keys.length) return `− ${prop}`;
			const was = from?.[prop];
			return was
				? `${prop} ${run(was)} ⇒ ${run(keys)}`
				: `+ ${prop} ${run(keys)}`;
		})
		.join('; ');
}

function kindWords(kind: string, props: string, bar?: Bar) {
	if (kind === 'gsap') return 'GSAP';
	if (kind === 'waapi') return 'Motion (WAAPI)';
	if (kind === 'css')
		return `CSS ${isTransition(bar) ? 'transition' : 'animation'} ${props}`;
	return kind;
}

/** A self-describing Markdown block: every saved edit on this route, with
    what an LLM needs to find it in source. Rows not on screen still list,
    from their identity alone. */
export function editsReport(route: string, edits: Edits, bars: Bar[]): string {
	const lines = [
		`Timeline edits — route ${route}  (apply in source; seconds unless noted)`,
		'',
	];
	for (const [key, edit] of Object.entries(edits)) {
		if (key.startsWith(NEW_KEY)) continue;
		const [kind, name, props, count] = key.split('|');
		const bar = bars.find(b => identity(b) === key);
		const group = Number(count) > 1 ? ` ×${count}` : '';
		const head = [
			`- "${name}"${group}`,
			kindWords(kind, props, bar),
			kind !== 'css' && `props: ${props}`,
			!edit.ease && bar && bar.ease !== '—' && `ease: ${bar.ease}`,
			bar && bar.selector !== '—' && `selector: ${bar.selector}`,
		];
		const stretched = bar && staggerOf(bar) ? ' (whole group)' : '';
		const changes = [
			!same(edit.delay, edit.fromDelay) &&
				`delay ${sec2(edit.fromDelay)} → ${sec2(edit.delay)}`,
			!same(edit.duration, edit.fromDuration) &&
				`duration ${sec2(edit.fromDuration)} → ${sec2(edit.duration)}${stretched}`,
			edit.ease &&
				`ease ${edit.fromEase ?? '?'} → ${presetName(edit.ease) ?? `cubic-bezier(${edit.ease.join(', ')})`}`,
			edit.props && `props ${propsLine(edit.props, kind as Bar['kind'])}`,
			edit.frames && `keys ${keysWords(edit.frames, edit.fromFrames)}`,
		];
		lines.push(
			head.filter(Boolean).join(' · '),
			`  ${changes.filter(Boolean).join(', ')}`,
			`  paste: ${pasteLine(edit, kind as Bar['kind'], bar)}`
		);
		if (edit.frames && kind === 'waapi')
			lines.push(`  WAAPI keyframes: ${waapiFrames(edit.frames)}`);
	}
	lines.push(
		'',
		"Find each element by its data-timeline=\"<name>\" attribute, then change the animation call that targets it. For staggered groups (×N) the delay is the group's start; a group duration is its whole span, so its paste line gives the per-unit duration and the stagger, both scaled. A new ease is a cubic-bezier: use the preset name when one is given, else the curve (GSAP needs CustomEase for it). Added props animate from the element's current value to the given one; removed props come out of the animation call. Keys are per prop at 0–1 of one iteration: GSAP percentage keyframes run under the tween's ease with easeEach none, Motion uses times, CSS @keyframes percentages merge into the existing block."
	);
	return lines.join('\n');
}
