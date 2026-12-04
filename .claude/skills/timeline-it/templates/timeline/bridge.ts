/* ─────────────────────────────────────────────────────────────────────
   Bridge — the Timeline as seen from outside: the Tree panel, the Row
   menu (context-menu.tsx), the console. A small external store; the
   Timeline connects itself (connect / publishRows) and without one
   mounted every call is a no-op that returns false.

   addRow(el): boolean          New animation on el, at the playhead,
                                600 ms (added.ts). An el that already has
                                a Row is highlighted instead (false).
   removeRow(el): boolean       removes el's New animation(s). Captured
                                Rows come from the source: they stay.
   renameRow(el, name): boolean display name of every Row on el ('' puts
                                the captured name back); the Copy report
                                reads it as a data-timeline name.
   highlightRow(el): boolean    opens the dock, selects el's Row, scrolls
                                it into view and pulses it.
   flashElement(el | els): void the red outline on el (flash.tsx), or on
                                several at once, scrolled into view first.
   openMenu(el, x, y, row?)     the Row menu at client x / y; `row` (an
                                edit.ts identity) narrows it to one Row.
   useTimelineElements()        ReadonlySet<Element>: every element with a
                                Row now, captured or added; the same Set
                                until membership changes.
   rowsOf(el): Capture[]        the Rows on el now.
   setReferenceResolver(fn)     how Copy reference names el's component
                                and source location (a React fiber lookup
                                plugs in here): fn(el) → { component?,
                                source? } | null.
   referenceOf(el): string      what Copy reference copies.
   In dev the same API sits on window.__dojoTimeline.
   ──────────────────────────────────────────────────────────────────── */

import { useSyncExternalStore } from 'react';
import { DEV_UI, type Capture } from './capture';
import { identity } from './edit';
import {
	addNew,
	labelOf,
	newElements,
	newIdsOf,
	pathOf,
	readAdded,
	removeNew,
	setName,
} from './added';

/** What the Timeline lends the bridge; it owns the state behind each. */
export type Host = {
	/** The session's start (null before anything is captured) and the
	    playhead, both performance.now() ms. */
	clock(): { origin: number | null; at: number };
	highlight(row: Capture): void;
	flash(targets: Element[]): void;
	/** A New animation was just made; it becomes a Row next frame. */
	added(id: string): void;
};
export type Reference = { component?: string; source?: string };
export type ReferenceResolver = (el: Element) => Reference | null;
export type Menu = { el: Element; row?: string; x: number; y: number };

let host: Host | null = null;
let rows: Capture[] = [];
let elements: ReadonlySet<Element> = new Set();
let menu: Menu | null = null;
let resolver: ReferenceResolver | null = null;
const NONE: ReadonlySet<Element> = new Set();
const listeners = new Set<() => void>();

const notify = () => listeners.forEach(l => l());
function subscribe(onChange: () => void) {
	listeners.add(onChange);
	return () => {
		listeners.delete(onChange);
	};
}

/** Rebuilds the element set; a new Set only when membership changed. */
function refresh() {
	const next = new Set([
		...rows.flatMap(r => r.targets.filter(t => t.isConnected)),
		...newElements(),
	]);
	if (next.size === elements.size && [...next].every(e => elements.has(e)))
		return;
	elements = next;
	notify();
}

/* ── the Timeline's side ───────────────────────────────────────────── */

/** The Timeline lends its handlers; returns the disconnect. */
export function connect(next: Host) {
	host = next;
	if (process.env.NODE_ENV !== 'production')
		(window as unknown as { __dojoTimeline?: unknown }).__dojoTimeline = API;
	return () => {
		if (host === next) host = null;
	};
}

/** Every Row the Timeline shows, after each capture change. */
export function publishRows(next: Capture[]) {
	rows = next;
	refresh();
}

/* ── the API ───────────────────────────────────────────────────────── */

export const rowsOf = (el: Element) => rows.filter(r => r.targets.includes(el));

export function addRow(el: Element): boolean {
	if (!host || !el.isConnected || el.closest(DEV_UI)) return false;
	if (rowsOf(el).length || newIdsOf(el).length) {
		highlightRow(el);
		return false;
	}
	const { origin, at } = host.clock();
	host.added(addNew(el, origin ?? at, at));
	refresh();
	return true;
}

export function removeRow(el: Element): boolean {
	const ids = new Set([
		...newIdsOf(el),
		...rowsOf(el).flatMap(r => (r.added ? [r.added] : [])),
	]);
	ids.forEach(removeNew);
	refresh();
	return ids.size > 0;
}

export function renameRow(el: Element, name: string): boolean {
	const own = rowsOf(el);
	own.forEach(r => setName(identity(r), name));
	return own.length > 0;
}

export function highlightRow(el: Element): boolean {
	const own = rowsOf(el);
	const row = own.find(r => r.added) ?? own[0];
	if (!host || !row) return false;
	host.highlight(row);
	return true;
}

export function flashElement(el: Element | Element[]) {
	host?.flash(Array.isArray(el) ? el : [el]);
}

export function openMenu(el: Element, x: number, y: number, row?: string) {
	menu = { el, row, x, y };
	notify();
}

export function closeMenu() {
	if (!menu) return;
	menu = null;
	notify();
}

export const useMenu = () =>
	useSyncExternalStore(
		subscribe,
		() => menu,
		() => null
	);

export const useTimelineElements = () =>
	useSyncExternalStore(
		subscribe,
		() => elements,
		() => NONE
	);

export function setReferenceResolver(fn: ReferenceResolver | null) {
	resolver = fn;
}

/** Component and source (when a resolver knows them), data-timeline, the
    Row name and a selector, one per line. */
export function referenceOf(el: Element): string {
	const ref = resolver?.(el) ?? null;
	const named = el.closest('[data-timeline]');
	const dataName = named?.getAttribute('data-timeline');
	const { names } = readAdded();
	const label = rowsOf(el).map(r => labelOf(r, names))[0];
	const own = el === named ? '' : ' (on an ancestor)';
	return [
		ref?.component && `component: <${ref.component}>`,
		ref?.source && `source: ${ref.source}`,
		dataName && `data-timeline: "${dataName}"${own}`,
		label && label !== dataName && `timeline row: "${label}"`,
		`selector: ${pathOf(el)}`,
	]
		.filter(Boolean)
		.join('\n');
}

const API = {
	addRow,
	removeRow,
	renameRow,
	highlightRow,
	flashElement,
	openMenu,
	rowsOf,
	referenceOf,
	setReferenceResolver,
	elements: () => elements,
};
