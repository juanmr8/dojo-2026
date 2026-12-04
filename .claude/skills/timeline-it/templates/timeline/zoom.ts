/* Zoom window over the timeline's axis, After Effects' time navigator in
   numbers: which slice of the full span the tracks show. A Zoom is two
   fractions of the full axis (0..1); windowAxis turns it into ms, a % for
   style.left / width, and ticks for the ruler. Persisted per page, per
   viewer, with the same storage fallback as prefs.ts. Navigator (the bar
   that drags it) lives in navigator.tsx. */

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useSyncExternalStore,
	type RefObject,
} from 'react';

/** The visible slice, as fractions of the full axis; from < to. */
export type Zoom = { from: number; to: number };

export const FULL: Zoom = { from: 0, to: 1 };

/** Narrowest window: 1% of the axis, or 50 ms, whichever is wider. */
const MIN_FRACTION = 0.01;
const MIN_WINDOW_MS = 50;
const EPSILON = 1e-6;

export const isFull = (z: Zoom) => z.from <= EPSILON && z.to >= 1 - EPSILON;

/** The narrowest span (a fraction) a window over `total` ms may have. */
export const minSpanOf = (total: number) =>
	Math.min(1, Math.max(MIN_FRACTION, MIN_WINDOW_MS / (total || 1)));

const clamp = (v: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, v));

/** Span between minSpan and 1, slid back inside [0, 1] without resizing. */
export function clampZoom(z: Zoom, minSpan = MIN_FRACTION): Zoom {
	const span = clamp(z.to - z.from, Math.min(minSpan, 1), 1);
	const from = clamp(z.from, 0, 1 - span);
	return { from, to: from + span };
}

/** Scales the window by `factor` (< 1 zooms in) keeping the point at
    `anchor` (0..1 of the visible window) where it is, under the cursor. */
export function zoomAround(
	z: Zoom,
	anchor: number,
	factor: number,
	minSpan = MIN_FRACTION
): Zoom {
	const span = z.to - z.from;
	const next = clamp(span * factor, Math.min(minSpan, 1), 1);
	const point = z.from + clamp(anchor, 0, 1) * span;
	const from = point - clamp(anchor, 0, 1) * next;
	return clampZoom({ from, to: from + next }, minSpan);
}

/** Slides the window by a fraction of the full axis, span kept. */
export function panBy(z: Zoom, delta: number): Zoom {
	const span = z.to - z.from;
	const from = clamp(z.from + delta, 0, 1 - span);
	return { from, to: from + span };
}

export type WindowAxis = {
	/** First visible ms, axis-relative (0..total). */
	start: number;
	/** Visible ms. */
	span: number;
	/** ms → % of the visible window, unclamped (clip with overflow-hidden). */
	pct: (ms: number) => string;
	/** A duration → % of the visible width (for style.width). */
	len: (ms: number) => string;
	/** Round tick times inside the window, ≤ ~8 of them. */
	ticks: number[];
	/** A fraction of the visible width → axis ms. */
	msAt: (fraction: number) => number;
};

const STEPS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10];

export function windowAxis(total: number, z: Zoom): WindowAxis {
	const start = z.from * total;
	const span = (z.to - z.from) * total || 1;
	const step = (STEPS.find(x => span / 1000 / x <= 8) ?? 30) * 1000;
	const first = Math.ceil(start / step - EPSILON);
	const last = Math.floor(Math.min(start + span, total) / step + EPSILON);
	return {
		start,
		span,
		pct: ms => `${((ms - start) / span) * 100}%`,
		len: ms => `${(ms / span) * 100}%`,
		ticks: Array.from(
			{ length: Math.max(0, last - first + 1) },
			(_, i) => (first + i) * step
		),
		msAt: f => start + f * span,
	};
}

/* ── persistence ───────────────────────────────────────────────────── */

const EVENT = 'timeline:zoom';
const memory = new Map<string, string | null>();
const keyOf = () => `timeline:zoom:${location.pathname}`;

function readRaw(): string | null {
	const key = keyOf();
	try {
		return localStorage.getItem(key);
	} catch {
		return memory.get(key) ?? null;
	}
}

function writeRaw(value: string | null) {
	const key = keyOf();
	memory.set(key, value);
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Kept in memory only; prefs.ts already warns about storage.
	}
	dispatchEvent(new Event(EVENT));
}

function parse(raw: string | null): Zoom {
	if (!raw) return FULL;
	const [from, to] = raw.split(',').map(Number);
	if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) return FULL;
	return clampZoom({ from, to }, 0);
}

function subscribe(onChange: () => void) {
	addEventListener(EVENT, onChange);
	return () => removeEventListener(EVENT, onChange);
}

/** [zoom, set] for this page's window; null or FULL clears it. */
export function useZoom() {
	// The raw string is the snapshot: stable between reads, unlike a parsed object.
	const raw = useSyncExternalStore(subscribe, readRaw, () => null);
	const zoom = useMemo(() => parse(raw), [raw]);
	const set = useCallback(
		(z: Zoom | null) => writeRaw(!z || isFull(z) ? null : `${z.from},${z.to}`),
		[]
	);
	return [zoom, set] as [Zoom, (z: Zoom | null) => void];
}

/* ── wheel ─────────────────────────────────────────────────────────── */

const ZOOM_PER_PX = 0.002;
const PINCH_PER_PX = 0.01;
const LINE_PX = 16;

/** Wheel on `ref`: Alt+wheel, or a pinch (ctrl+wheel), zooms around the
    cursor; a horizontal wheel (or Shift+wheel) pans while zoomed. Anything
    else scrolls as usual. The anchor is measured on `track` when given
    (the time column), else on `ref` itself; `total` (ms) enforces the
    50 ms floor, else only the 1% one applies. */
export function useWheelZoom(
	ref: RefObject<HTMLElement | null>,
	zoom: Zoom,
	onZoom: (z: Zoom | null) => void,
	{
		total,
		track,
	}: { total?: number; track?: RefObject<HTMLElement | null> } = {}
) {
	const latest = useRef({ zoom, onZoom, total });
	useEffect(() => {
		latest.current = { zoom, onZoom, total };
	});
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const handleWheel = (e: WheelEvent) => {
			const { zoom, onZoom, total } = latest.current;
			const rect = (track?.current ?? el).getBoundingClientRect();
			if (!rect.width) return;
			const unit = e.deltaMode === 1 ? LINE_PX : 1;
			const emit = (z: Zoom) => onZoom(isFull(z) ? null : z);
			if (e.altKey || e.ctrlKey) {
				e.preventDefault();
				const rate = e.ctrlKey && !e.altKey ? PINCH_PER_PX : ZOOM_PER_PX;
				const anchor = (e.clientX - rect.left) / rect.width;
				return emit(
					zoomAround(
						zoom,
						anchor,
						Math.exp(e.deltaY * unit * rate),
						total ? minSpanOf(total) : MIN_FRACTION
					)
				);
			}
			if (isFull(zoom)) return;
			const dx =
				Math.abs(e.deltaX) > Math.abs(e.deltaY)
					? e.deltaX
					: e.shiftKey
						? e.deltaY
						: 0;
			if (!dx) return;
			e.preventDefault();
			emit(panBy(zoom, ((dx * unit) / rect.width) * (zoom.to - zoom.from)));
		};
		el.addEventListener('wheel', handleWheel, { passive: false });
		return () => el.removeEventListener('wheel', handleWheel);
	}, [ref, track]);
}
