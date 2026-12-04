/* Per-viewer panel prefs in localStorage, with an in-memory fallback when
   storage throws (private mode, blocked site data). One flag or size per key. */

import { useCallback, useSyncExternalStore } from 'react';

const EVENT = 'timeline:prefs';
const memory = new Map<string, boolean>();

function read(key: string, fallback: boolean) {
	try {
		const v = localStorage.getItem(key);
		return v === null ? fallback : v === '1';
	} catch {
		return memory.get(key) ?? fallback;
	}
}

function write(key: string, value: boolean) {
	memory.set(key, value);
	try {
		localStorage.setItem(key, value ? '1' : '0');
	} catch (e) {
		console.warn(
			'timeline: localStorage unavailable, panel state not kept across reloads',
			e
		);
	}
	dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
	addEventListener(EVENT, onChange);
	return () => removeEventListener(EVENT, onChange);
}

/** [value, set] for one persisted flag. */
export function usePref(key: string, fallback: boolean) {
	const value = useSyncExternalStore(
		subscribe,
		() => read(key, fallback),
		() => fallback
	);
	const set = useCallback(
		(next: boolean | ((prev: boolean) => boolean)) =>
			write(key, typeof next === 'function' ? next(read(key, fallback)) : next),
		[key, fallback]
	);
	return [value, set] as const;
}

const sizes = new Map<string, number | null>();

function readSize(key: string): number | null {
	try {
		const v = Number(localStorage.getItem(key));
		return v > 0 ? v : null;
	} catch {
		return sizes.get(key) ?? null;
	}
}

function writeSize(key: string, value: number | null) {
	sizes.set(key, value);
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, String(Math.round(value)));
	} catch {
		// Kept in memory only; usePref already warned once.
	}
	dispatchEvent(new Event(EVENT));
}

/** [px, set] for one persisted size; null means the default. */
export function useSizePref(key: string) {
	const value = useSyncExternalStore(
		subscribe,
		() => readSize(key),
		() => null
	);
	const set = useCallback((next: number | null) => writeSize(key, next), [key]);
	return [value, set] as const;
}
