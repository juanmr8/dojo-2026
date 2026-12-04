/* ─────────────────────────────────────────────────────────────────────
   Capture — what the Timeline reads. No UI here.

   Sources, scanned every frame and kept once seen (finished GSAP tweens
   leave the global timeline, Motion cancels its WAAPI animations):
   gsap   — gsap.globalTimeline, nested; absolute start walks parents.
            ScrollTrigger-driven tweens are listed apart, by trigger.
   waapi  — document.getAnimations(): Motion's hardware-accelerated
            values (opacity, transform string, filter, clipPath,
            backgroundColor), plus CSS animations and transitions.
   track  — anything else, e.g. Motion's x / y / scale / rotate, which
            run on the JS thread. Call it where the animation starts.
   A new animation starting after every bar has ended (a replay, a
   reload) opens a fresh session; replay() restarts what was seen and
   re-reads it in place instead, and nothing opens one while paused
   (seek / play: transport.ts). Each row keeps its runtime handles
   (`keys`: the tweens / Animations it reads) so edit.ts can retime
   them. One clock: performance.now().
   New animations (added.ts) are WAAPI Animations whose id starts with
   NEW_ID: read like any other, tagged `added`, and dropped once
   cancelled (removed, or replaced after a remount).
   ──────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from 'react';
import { playAll, restartAll, seekAll } from './transport';

export type Kind = 'gsap' | 'waapi' | 'css' | 'track';

type Common = {
	/** Stable per row, for React keys and open state. */
	id: number;
	/** data-timeline of the target (or its closest named ancestor), else a short fallback. */
	name: string;
	/** Number of targets; the label reads `name ×count` when > 1. */
	count: number;
	props: string;
	kind: Kind;
	/** The tweens / Animations behind the row (the seen-map keys); empty for track(). */
	keys: object[];
	targets: Element[];
	selector: string;
	ease: string;
	yoyo: boolean;
	/** Set on a New animation (a row added by hand): its id in added.ts. */
	added?: string;
};

export type Bar = Common & {
	/** performance.now() ms when the value starts moving. */
	begin: number;
	/** ms of wait before begin. */
	delay: number;
	/** ms per iteration. */
	duration: number;
	iterations: number;
};

export type ScrollRow = Common & { range: string };
export type Capture = Bar | ScrollRow;

/** The slice of gsap this panel reads and retimes; pass the real `gsap`. */
export type GsapAnim = {
	startTime: { (): number; (value: number): unknown };
	delay: { (): number; (value: number): unknown };
	duration: { (): number; (value: number): unknown };
	repeat(): number;
	yoyo?(): boolean;
	timeScale(): number;
	totalTime: { (): number; (value: number): unknown };
	totalDuration(): number;
	restart(includeDelay?: boolean): unknown;
	pause(): unknown;
	play(): unknown;
	parent: GsapAnim | null;
	/** Set on timelines; a child's delay() only moves it when this is on. */
	smoothChildTiming?: boolean;
	targets?: () => unknown[];
	vars: Record<string, unknown>;
	scrollTrigger?: { vars: { start?: unknown; end?: unknown; scrub?: unknown } };
};
export type GsapLike = {
	globalTimeline: {
		time(): number;
		getChildren(
			nested?: boolean,
			tweens?: boolean,
			timelines?: boolean
		): GsapAnim[];
	};
};

/** Animation.id prefix of a New animation; added.ts sets it. */
export const NEW_ID = 'timeline:new:';

/** One clock for every source; document.timeline lags until the first frame. */
export const now = () => performance.now();
let nextId = 1;

/* ── track(): the escape hatch ─────────────────────────────────────── */

const queue: { key: object; bar: Bar }[] = [];

/** Record an animation the runtime can't see. Seconds, like Motion. The
    row flashes the element whose data-timeline equals the label. */
export function track(
	label: string,
	{
		delay = 0,
		duration,
		repeat = 0,
	}: { delay?: number; duration: number; repeat?: number }
) {
	if (typeof document === 'undefined') return;
	queue.push({
		key: {},
		bar: {
			id: nextId++,
			name: label,
			count: 1,
			props: 'tracked',
			kind: 'track',
			keys: [],
			targets: [],
			selector: `[data-timeline="${label}"]`,
			ease: '—',
			yoyo: false,
			begin: now() + delay * 1000,
			delay: delay * 1000,
			duration: duration * 1000,
			iterations: repeat < 0 ? Infinity : repeat + 1,
		},
	});
}

/* ── naming ────────────────────────────────────────────────────────── */

const elements = (list: unknown[]) =>
	list.filter((t): t is Element => t instanceof Element);

/** data-timeline on the element or its closest ancestor wins (`own`: only
    the element's, as a New animation is named); else `tag "text…"`. */
function nameOf(target: unknown, own = false): string {
	if (target === window) return 'window';
	if (!(target instanceof Element)) return target ? 'object' : 'unknown';
	const named = (own ? target : target.closest('[data-timeline]'))
		?.getAttribute('data-timeline');
	if (named) return named;
	const tag = target.tagName.toLowerCase();
	const text = target.textContent?.trim().replace(/\s+/g, ' ') ?? '';
	if (text)
		return `${tag} "${text.length > 16 ? `${text.slice(0, 16)}…` : text}"`;
	const cls = target.classList[0];
	return cls ? `${tag}.${cls}` : tag;
}

function selectorOf(target: Element | undefined, count: number): string {
	if (!target) return '—';
	const id = target.id ? `#${target.id}` : '';
	const cls = [...target.classList]
		.slice(0, 2)
		.map(c => `.${c}`)
		.join('');
	return `${target.tagName.toLowerCase()}${id}${cls}${count > 1 ? ` (${count})` : ''}`;
}

function common(
	key: object,
	raw: unknown[],
	props: string,
	kind: Kind,
	ease: string,
	yoyo: boolean
) {
	const targets = elements(raw);
	return {
		id: nextId++,
		name: nameOf(raw[0]),
		count: targets.length,
		props,
		kind,
		keys: [key],
		targets,
		selector: selectorOf(targets[0], targets.length),
		ease,
		yoyo,
	};
}

/* ── discovery ─────────────────────────────────────────────────────── */

const NOT_PROPS = new Set([
	'duration',
	'delay',
	'ease',
	'stagger',
	'repeat',
	'repeatDelay',
	'yoyo',
	'id',
	'paused',
	'overwrite',
	'immediateRender',
	'lazy',
	'scrollTrigger',
	'data',
	'onStart',
	'onUpdate',
	'onComplete',
	'onRepeat',
	'onReverseComplete',
	'startAt',
	'runBackwards',
	'inherit',
	'callbackScope',
	'keyframes',
	'parent',
]);

function gsapEase(vars: object): string {
	if (!('ease' in vars)) return 'power1.out';
	return typeof vars.ease === 'string' ? vars.ease : 'custom';
}

/** A tween on another GSAP animation (e.g. tweening its totalProgress) is
    plumbing: the animation it drives shows up as its own row. */
const drivesAnimation = (targets: unknown[]) =>
	targets.length > 0 &&
	targets.every(
		t => typeof (t as { totalProgress?: unknown }).totalProgress === 'function'
	);

function readGsap(tween: GsapAnim, globalTime: number): Capture | null {
	if (drivesAnimation(tween.targets?.() ?? [])) return null;
	const props = Object.keys(tween.vars)
		.filter(k => !NOT_PROPS.has(k))
		.join(' ');
	const base = common(
		tween,
		tween.targets?.() ?? [],
		props,
		'gsap',
		gsapEase(tween.vars),
		tween.yoyo?.() ?? false
	);

	let start = tween.startTime();
	let scale = tween.timeScale();
	let trigger = tween.scrollTrigger;
	for (let p = tween.parent; p?.parent; p = p.parent) {
		start = p.startTime() + start / p.timeScale();
		scale *= p.timeScale();
		trigger ??= p.scrollTrigger;
	}
	if (trigger) {
		const {
			start: from = 'top bottom',
			end: to = 'bottom top',
			scrub,
		} = trigger.vars;
		const range = `${String(from)} → ${String(to)}${scrub ? ' · scrub' : ''}`;
		return { ...base, range };
	}
	const duration = (tween.duration() / scale) * 1000;
	if (!duration) return null;
	// startTime() already includes the delay.
	return {
		...base,
		begin: now() + (start - globalTime) * 1000,
		delay: (tween.delay() / scale) * 1000,
		duration,
		iterations: tween.repeat() < 0 ? Infinity : tween.repeat() + 1,
	};
}

/** Timing easing, else the first keyframe's (CSS animations put it there). */
function waapiEase(effect: KeyframeEffect): string {
	const timing = effect.getTiming().easing ?? 'linear';
	const keyed = effect
		.getKeyframes()
		.find(k => k.easing && k.easing !== 'linear')?.easing;
	const ease = timing === 'linear' && keyed ? keyed : timing;
	// Motion bakes springs and custom curves into linear(…), hundreds of chars.
	return ease.startsWith('linear(') ? 'linear(…) spring / custom' : ease;
}

/** The dev tools' own elements (panels, tooltips, collapsibles) are not the piece's. */
export const DEV_UI =
	'.dojo-ui, [data-radix-popper-content-wrapper], [data-slot]';

function readWaapi(a: Animation): Capture | null {
	const effect = a.effect;
	if (!(effect instanceof KeyframeEffect)) return null;
	if (effect.target?.closest(DEV_UI)) return null;
	const css =
		a instanceof CSSAnimation
			? a.animationName
			: a instanceof CSSTransition
				? a.transitionProperty
				: null;
	const kind: Kind = css === null ? 'waapi' : 'css';
	const props =
		css ??
		[...new Set(effect.getKeyframes().flatMap(k => Object.keys(k)))]
			.filter(
				k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)
			)
			.join(' ');
	const t = effect.getTiming();
	const yoyo =
		t.direction === 'alternate' || t.direction === 'alternate-reverse';
	const added = a.id.startsWith(NEW_ID) ? a.id.slice(NEW_ID.length) : undefined;
	const raw = effect.target ? [effect.target] : [];
	const base = {
		...common(a, raw, props, kind, waapiEase(effect), yoyo),
		...(added && { added, name: nameOf(raw[0], true) }),
	};
	if (a.timeline !== document.timeline)
		return { ...base, range: 'scroll timeline' };
	const duration = typeof t.duration === 'number' ? t.duration : 0;
	// Pending (no startTime yet) → read it next frame.
	if (!duration || a.startTime === null || typeof a.currentTime !== 'number')
		return null;
	const rate = a.playbackRate || 1;
	const delay = (t.delay ?? 0) / rate;
	return {
		...base,
		begin: now() - a.currentTime / rate + delay,
		delay,
		duration: duration / rate,
		iterations: t.iterations ?? 1,
	};
}

export const isBar = (c: Capture): c is Bar => 'begin' in c;
export const active = (b: Bar) =>
	b.duration * (Number.isFinite(b.iterations) ? b.iterations : 1);
export const end = (b: Bar) => b.begin + active(b);

/** Where a row sorts: its wait's start; a New animation, where it starts moving. */
const startOf = (b: Bar) => (b.added ? b.begin : b.begin - b.delay);

/** Same-target, same-timing WAAPI rows (Motion splits opacity/filter) become one; sorted by start. */
export function merge(bars: Bar[]): Bar[] {
	const byKey = new Map<string, Bar>();
	for (const b of bars) {
		const key = `${b.kind}|${b.name}|${b.count}|${Math.round(b.begin)}|${Math.round(b.duration)}|${b.added ?? ''}`;
		const prev = byKey.get(key);
		byKey.set(
			key,
			prev
				? {
						...prev,
						props: `${prev.props} ${b.props}`,
						keys: [...prev.keys, ...b.keys],
						targets: [...prev.targets, ...b.targets],
					}
				: b
		);
	}
	return [...byKey.values()].sort((a, b) => startOf(a) - startOf(b));
}

/** Seen animations; a new one starting after every bar ended drops the old session.
    `onArrive` gets the merged rows holding animations first seen this frame,
    before they paint (edit.ts applies saved edits there). */
export function useCapture(
	gsap: GsapLike | undefined,
	enabled: boolean,
	onArrive?: (fresh: Bar[]) => void
) {
	const seen = useRef(new Map<object, Capture>());
	const [rows, setRows] = useState<Capture[]>([]);
	/** Absolute ms the playhead is parked at, or null while playing. */
	const [paused, setPaused] = useState<number | null>(null);
	const pausedRef = useRef<number | null>(null);
	const arrive = useRef(onArrive);
	useEffect(() => {
		arrive.current = onArrive;
	});

	useEffect(() => {
		if (!enabled) return;
		let raf = 0;
		const add = (
			key: object,
			c: Capture | null,
			changes: { n: number; fresh: Set<object> }
		) => {
			if (!c) return;
			if (isBar(c)) {
				const bars = [...seen.current.values()].filter(isBar);
				const finite = bars.filter(b => Number.isFinite(b.iterations));
				const sessionEnd = Math.max(...finite.map(end));
				if (
					pausedRef.current === null &&
					finite.length &&
					c.begin - c.delay > sessionEnd + 300
				)
					for (const [k, v] of seen.current)
						if (isBar(v) && Number.isFinite(v.iterations))
							seen.current.delete(k);
			}
			// A label is a track()'s identity: StrictMode or a replay calls it again.
			if (c.kind === 'track')
				for (const [k, v] of seen.current)
					if (v.kind === 'track' && v.name === c.name) seen.current.delete(k);
			seen.current.set(key, c);
			changes.n++;
			if (isBar(c)) changes.fresh.add(key);
		};
		const tick = () => {
			const changes = { n: 0, fresh: new Set<object>() };
			for (const { key, bar } of queue.splice(0)) add(key, bar, changes);
			const globalTime = gsap?.globalTimeline.time() ?? 0;
			for (const tween of gsap?.globalTimeline.getChildren(true, true, false) ??
				[])
				if (!seen.current.has(tween))
					add(tween, readGsap(tween, globalTime), changes);
			for (const a of document.getAnimations())
				if (!seen.current.has(a)) add(a, readWaapi(a), changes);
			// A cancelled New animation was removed or replaced: its row goes.
			for (const [k, v] of seen.current)
				if (v.added && (k as Animation).playState === 'idle') {
					seen.current.delete(k);
					changes.n++;
				}
			if (changes.fresh.size)
				arrive.current?.(
					merge([...seen.current.values()].filter(isBar)).filter(b =>
						b.keys.some(k => changes.fresh.has(k))
					)
				);
			if (changes.n) setRows([...seen.current.values()]);
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [enabled, gsap]);

	/** Time bars the transport can drive: track() runs on its own. */
	const driven = () =>
		[...seen.current].filter(
			(e): e is [object, Bar] => isBar(e[1]) && e[1].kind !== 'track'
		);
	const park = (at: number | null) => {
		pausedRef.current = at;
		setPaused(at);
	};

	/** Pause every bar at absolute time `at`. */
	const seek = (at: number) => {
		park(at);
		seekAll(driven(), gsap, at);
	};

	/** Resume from the parked time; bars shift so the playhead carries on from there. */
	const play = () => {
		const at = pausedRef.current;
		if (at === null) return;
		const shift = now() - at;
		playAll(driven(), gsap);
		for (const [key, c] of driven())
			seen.current.set(key, { ...c, begin: c.begin + shift });
		park(null);
		setRows([...seen.current.values()]);
	};

	const rescan = () => {
		play();
		seen.current.clear();
		setRows([]);
	};

	/** Book-keeping after a retime: every animation behind `keys` moved by
	    `shift` ms and now runs `duration` ms per iteration. */
	const moved = (keys: object[], shift: number, duration: number) => {
		for (const key of keys) {
			const c = seen.current.get(key);
			if (!c || !isBar(c)) continue;
			seen.current.set(key, {
				...c,
				begin: c.begin + shift,
				delay: c.delay + shift,
				duration,
			});
		}
		setRows([...seen.current.values()]);
	};

	/** Play every seen time bar again from its delay, and re-read it in place:
	    same rows, same ids, fresh begin. Scroll rows and track() stay as they are. */
	const replay = () => {
		park(null);
		restartAll(driven(), gsap);
		const globalTime = gsap?.globalTimeline.time() ?? 0;
		for (const [key, c] of driven()) {
			const fresh =
				c.kind === 'gsap'
					? readGsap(key as GsapAnim, globalTime)
					: // Pending until next frame: it starts now, after its delay.
						{ ...c, begin: now() + c.delay };
			if (fresh && isBar(fresh))
				seen.current.set(key, { ...fresh, id: c.id, name: c.name });
		}
		setRows([...seen.current.values()]);
	};

	return { rows, rescan, moved, replay, paused, seek, play };
}
