/* ─────────────────────────────────────────────────────────────────────
   Added — New animations (Rows added by hand on elements the source
   doesn't animate) and Row names (renames). No UI here.

   A New animation is a WAAPI Animation on the element: id NEW_ID+<id>,
   empty keyframes, 600 ms, ease-out, fill both, starting at the
   playhead. capture.ts reads it like any Motion row (tagged `added`), so
   + prop, lanes, the ease, drags, Effects drops, seek and replay work
   unchanged; its edit is saved under new|<id> (edit.ts).
   persist — per route in localStorage (timeline:added:<path>): each New
             animation's element as a selector path, its delay from the
             session's start and its duration; and the names (row
             identity → display name). Read, merged, written back; the
             edits key is edit.ts's alone.
   live    — useNewAnimations() keeps one Animation per saved row: made
             on load once the page's own animations are seen (the delay
             counts from the same start), remade at once when its element
             left the DOM (a Tuner replay remounts the piece), adopted
             back after a hot reload.
   path    — the element's own data-timeline or id when unique, else
             tag:nth-of-type steps up to the closest uniquely named
             ancestor (data-timeline or id), else from body.
   copy    — newAnimationsReport(): one block per New animation with
             WAAPI and GSAP / Motion code; namesReport(): renamed
             captured rows as data-timeline names to set.
   ──────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { DEV_UI, NEW_ID, now, type Bar, type Capture } from './capture';
import { cssEase, easeLine, presetName, toCurve, type Curve } from './ease';
import { identity, NEW_KEY, saveEdit, type Edits } from './edit';
import { framesLine, waapiFrames, type Frames } from './keyframes';
import { gsapGlobal } from './props';

export type NewRow = {
	id: string;
	/** The element, as pathOf() wrote it. */
	selector: string;
	tag: string;
	/** ms from the session's start (the axis origin) to the playhead it was added at. */
	delay: number;
	/** ms, before any edit. */
	duration: number;
};
type Saved = { rows: NewRow[]; names: Record<string, string> };

export const NEW_DURATION_MS = 600;
const NEW_EASE = 'ease-out';
/** Frames to wait for the page's own animations on load before starting anyway. */
const WAIT_FRAMES = 60;

/* ── persistence (per route, per viewer) ───────────────────────────── */

const EVENT = 'timeline:added';
const EMPTY: Saved = { rows: [], names: {} };
const memory = new Map<string, string>();
let cache = { raw: '', saved: EMPTY };

const storageKey = () => `timeline:added:${location.pathname}`;

function readRaw(): string {
	try {
		return localStorage.getItem(storageKey()) ?? '';
	} catch {
		return memory.get(storageKey()) ?? '';
	}
}

/** Parsed once per change, so the snapshot stays referentially stable. */
export function readAdded(): Saved {
	const raw = readRaw();
	if (raw === cache.raw) return cache.saved;
	let saved = EMPTY;
	try {
		const parsed = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
		if (parsed && typeof parsed === 'object')
			saved = {
				rows: Array.isArray(parsed.rows) ? parsed.rows : [],
				names:
					parsed.names && typeof parsed.names === 'object' ? parsed.names : {},
			};
	} catch {}
	cache = { raw, saved };
	return saved;
}

/** Read, change, write back: one gesture never drops another's rows. */
function update(change: (saved: Saved) => Saved) {
	const next = change(readAdded());
	const raw = JSON.stringify(next);
	memory.set(storageKey(), raw);
	try {
		if (next.rows.length || Object.keys(next.names).length)
			localStorage.setItem(storageKey(), raw);
		else localStorage.removeItem(storageKey());
	} catch (e) {
		console.warn('timeline: localStorage unavailable, rows not kept', e);
	}
	dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
	addEventListener(EVENT, onChange);
	return () => removeEventListener(EVENT, onChange);
}

export const useAdded = () =>
	useSyncExternalStore(subscribe, readAdded, () => EMPTY);

/** A row's display name ('' or blank clears it); key is its identity. */
export function setName(key: string, name: string) {
	update(saved => {
		const names = { ...saved.names };
		if (name.trim()) names[key] = name.trim();
		else delete names[key];
		return { ...saved, names };
	});
}

/** The name a row shows: its rename, else what capture called it. */
export const labelOf = (row: Capture, names: Record<string, string>) =>
	names[identity(row)] ?? row.name;

/* ── path ──────────────────────────────────────────────────────────── */

function unique(selector: string) {
	try {
		return document.querySelectorAll(selector).length === 1;
	} catch {
		return false;
	}
}

/** `[data-timeline="x"]` or `#id` when that names only this element. */
function anchorOf(el: Element): string | null {
	const name = el.getAttribute('data-timeline');
	const byName = name && `[data-timeline="${name.replace(/["\\]/g, '\\$&')}"]`;
	if (byName && unique(byName)) return byName;
	const byId = el.id && `#${CSS.escape(el.id)}`;
	return byId && unique(byId) ? byId : null;
}

/** A selector that finds this element again after a reload or remount. */
export function pathOf(el: Element): string {
	const steps: string[] = [];
	for (
		let n: Element | null = el;
		n && n !== document.body && n !== document.documentElement;
		n = n.parentElement
	) {
		const anchor = anchorOf(n);
		if (anchor) return [anchor, ...steps].join(' > ');
		const tag = n.tagName.toLowerCase();
		const same = [...(n.parentElement?.children ?? [])].filter(
			c => c.tagName === n?.tagName
		);
		steps.unshift(
			same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(n) + 1})` : tag
		);
	}
	return ['body', ...steps].join(' > ');
}

function resolvePath(selector: string): Element | null {
	try {
		const el = document.querySelector(selector);
		return el && !el.closest(DEV_UI) ? el : null;
	} catch {
		return null;
	}
}

/* ── live ──────────────────────────────────────────────────────────── */

/** One Animation per New animation id, this page life. */
const live = new Map<string, Animation>();

const targetOf = (a: Animation | undefined) =>
	a?.effect instanceof KeyframeEffect ? a.effect.target : null;

/** Starts the row's Animation on el, its time 0 at `start` (performance.now() ms). */
function start(row: NewRow, el: Element, at: number) {
	live.get(row.id)?.cancel();
	const a = el.animate([], {
		id: `${NEW_ID}${row.id}`,
		duration: row.duration,
		delay: row.delay,
		easing: NEW_EASE,
		fill: 'both',
	});
	// startTime is on document.timeline, which can lag performance.now()
	// (it stalls while the tab is hidden): offset from its now.
	const timeline = document.timeline.currentTime;
	a.startTime =
		typeof timeline === 'number' ? timeline - (now() - at) : at;
	live.set(row.id, a);
}

/** Adds a New animation on el at the playhead `at`; `origin` is the session's start. */
export function addNew(el: Element, origin: number, at: number): string {
	const row: NewRow = {
		id: Math.random().toString(36).slice(2, 8),
		selector: pathOf(el),
		tag: el.tagName.toLowerCase(),
		delay: Math.max(0, Math.round(at - origin)),
		duration: NEW_DURATION_MS,
	};
	update(saved => ({ ...saved, rows: [...saved.rows, row] }));
	start(row, el, origin);
	return row.id;
}

/** Removes a New animation: its Animation, its saved row, name and edit. */
export function removeNew(id: string) {
	live.get(id)?.cancel();
	live.delete(id);
	update(saved => {
		const names = { ...saved.names };
		delete names[`${NEW_KEY}${id}`];
		return { rows: saved.rows.filter(r => r.id !== id), names };
	});
	saveEdit(`${NEW_KEY}${id}`, null);
}

/** Ids of the New animations running on el. */
export const newIdsOf = (el: Element) =>
	[...live].filter(([, a]) => targetOf(a) === el).map(([id]) => id);

/** Elements carrying a New animation now. */
export const newElements = () =>
	[...live.values()]
		.map(targetOf)
		.filter((t): t is Element => !!t?.isConnected);

/** Keeps every saved New animation running on its element. `origin`: the
    session's start once the page's own animations are seen, else null. */
export function useNewAnimations(enabled: boolean, origin: () => number | null) {
	const latest = useRef(origin);
	useEffect(() => {
		latest.current = origin;
	});
	useEffect(() => {
		if (!enabled) return;
		let raf = 0;
		let frames = 0;
		const tick = () => {
			frames++;
			for (const row of readAdded().rows) {
				const a = live.get(row.id);
				if (a && a.playState !== 'idle' && targetOf(a)?.isConnected) continue;
				if (a && !targetOf(a)?.isConnected) a.cancel();
				// A hot reload forgot the map, not the Animation: take it back.
				const kept = document
					.getAnimations()
					.find(x => x.id === `${NEW_ID}${row.id}` && x.playState !== 'idle');
				if (!a && kept) {
					live.set(row.id, kept);
					continue;
				}
				const el = resolvePath(row.selector);
				if (!el) continue;
				// Remounted: the piece's new session starts now.
				if (a) start(row, el, now());
				else {
					const at = latest.current() ?? (frames > WAIT_FRAMES ? now() : null);
					if (at !== null) start(row, el, at);
				}
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [enabled]);
}

/* ── copy ──────────────────────────────────────────────────────────── */

const sec = (ms: number) => +(ms / 1000).toFixed(3);
const sec2 = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/** `+ opacity 0 → 1 @… → …` per prop. */
const keysText = (frames: Frames) =>
	Object.entries(frames)
		.map(
			([prop, keys]) =>
				`${prop} ${keys
					.map((k, i) =>
						i === 0 || i === keys.length - 1
							? k.value
							: `${k.value} @${Math.round(k.at * 100)}%`
					)
					.join(' → ')}`
		)
		.join('; ');

/** The New animations section of the Copy report, or '' when there are none. */
export function newAnimationsReport(
	route: string,
	rows: NewRow[],
	names: Record<string, string>,
	edits: Edits,
	bars: Bar[]
): string {
	if (!rows.length) return '';
	const lines = [
		`New animations — route ${route}`,
		'',
		'⚠ NEW CODE. These animate parts of the site that do NOT animate in the source: there is no existing animation call to change. Bringing them back means writing a new animation for each element below, in the piece\'s own idiom (GSAP if it uses GSAP, else Motion / WAAPI). Delays count from the start of the page\'s load animations. Each holds its first keys before it starts and its last after (fill both / immediateRender).',
		'',
	];
	const gsap = !!gsapGlobal();
	for (const row of rows) {
		const key = `${NEW_KEY}${row.id}`;
		const bar = bars.find(b => b.added === row.id);
		const edit = edits[key];
		const name = names[key];
		const delay = bar?.delay ?? edit?.delay ?? row.delay;
		const duration = bar?.duration ?? edit?.duration ?? row.duration;
		const curve: Curve | null = edit?.ease ?? toCurve(NEW_EASE);
		const easing = edit?.ease ? cssEase(edit.ease) : NEW_EASE;
		const frames = Object.fromEntries(
			Object.entries(edit?.frames ?? {}).filter(([, k]) => k.length > 0)
		);
		const el = name ? `[data-timeline="${name}"]` : row.selector;
		lines.push(
			[
				`- "${name ?? bar?.name ?? row.tag}" (new) · <${row.tag}>`,
				`selector: ${row.selector}`,
				name && `add data-timeline="${name}" to it`,
			]
				.filter(Boolean)
				.join(' · '),
			`  delay ${sec2(delay)} · duration ${sec2(duration)} · ease ${edit?.ease ? (presetName(edit.ease) ?? easing) : NEW_EASE}`
		);
		if (!Object.keys(frames).length) {
			lines.push('  no props yet: nothing animates, nothing to write');
			continue;
		}
		const options = `delay: ${Math.round(delay)}, duration: ${Math.round(duration)}, easing: '${easing}', fill: 'both'`;
		const timing = `delay: ${sec(delay)}, duration: ${sec(duration)}`;
		// Inline: the trailing // note easeLine may add would swallow the `})`.
		const ease = curve
			? `, ${easeLine(curve, gsap ? 'gsap' : 'waapi').replace(/\s*\/\/.*$/, '')}`
			: '';
		lines.push(
			`  keys ${keysText(frames)}`,
			`  WAAPI: document.querySelector('${el}').animate(${waapiFrames(frames)}, { ${options} })`,
			gsap
				? `  GSAP: gsap.to('${el}', { ${framesLine(frames, 'gsap')}, ${timing}, immediateRender: true${ease} })`
				: `  Motion: animate('${el}', { ${framesLine(frames, 'waapi')} }, { ${timing}${ease} })`
		);
	}
	return lines.join('\n');
}

/** Renamed captured rows: the data-timeline name each element should get. */
export function namesReport(
	names: Record<string, string>,
	rows: Capture[]
): string {
	const renamed = Object.entries(names).filter(([k]) => !k.startsWith(NEW_KEY));
	if (!renamed.length) return '';
	return [
		'Renamed rows — set data-timeline="<new name>" on each element (replacing the old one if it has one):',
		'',
		...renamed.map(([key, name]) => {
			const [, was] = key.split('|');
			const row = rows.find(r => identity(r) === key);
			const where = row && row.selector !== '—' ? ` · selector: ${row.selector}` : '';
			return `- "${was}" → data-timeline="${name}"${where}`;
		}),
	].join('\n');
}
