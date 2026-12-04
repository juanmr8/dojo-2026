'use client';

/* ─────────────────────────────────────────────────────────────────────
   Fields — editable values for the panel's details. No timeline state.

   ScrubField — an After Effects-style number, in ms, shown as seconds.
     drag   — 10 ms/px snapped to 50 ms; Shift free (1 ms), Alt fine
              (1 ms/px). onChange live, onCommit on release; Esc cancels.
     click  — no movement → a text input: 0.45, .45, 450ms, 0.45s.
              Enter / blur commit, Esc cancels, ↑↓ step (Shift ×10,
              Alt 10 ms).
     focus  — a spinbutton: ↑↓ step and commit at once, Enter types.
   parseSeconds — the input's parser, text → ms or null.
   ValueField — a prop value as text ('20px', 'blur(4px)'), same feel:
     drag scrubs the number and keeps its unit (Shift ×10, Alt ×0.1;
     unitless values up to 1 move 0.01/px, others 1/px); click types.
     Not a single number (inset(…), a transform list): typing only.
   ──────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from 'react';
import type {
	KeyboardEvent as ReactKeyboardEvent,
	PointerEvent as ReactPointerEvent,
} from 'react';
import { cn } from '@/ui/utils';
import { SNAP_MS } from './edit';

/** Under this a press is a click, not a scrub. */
const CLICK_PX = 3;
const MS_PER_PX = 10;

const secs = (ms: number) => (ms / 1000).toFixed(2);
/** The input's text: seconds, no rounding (433 → 0.433). */
const draftOf = (ms: number) => String(ms / 1000);

/** '0.45' | '.45' | '0.45s' | '450ms' → ms; anything else → null. */
export function parseSeconds(text: string): number | null {
	const m = /^(\d+\.?\d*|\.\d+)\s*(ms|s)?$/.exec(text.trim().toLowerCase());
	if (!m) return null;
	const n = Number(m[1]);
	return Math.round(m[2] === 'ms' ? n : n * 1000);
}

/** The value after a drag of dx px from `from`, read from the move's modifiers. */
function scrubTo(from: number, dx: number, ev: PointerEvent, min: number) {
	if (ev.altKey) return Math.max(min, Math.round(from + dx));
	const raw = from + dx * MS_PER_PX;
	const ms = ev.shiftKey
		? Math.round(raw)
		: Math.round(raw / SNAP_MS) * SNAP_MS;
	return Math.max(min, ms);
}

const arrow = (e: ReactKeyboardEvent) =>
	e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
const step = (e: ReactKeyboardEvent) =>
	e.shiftKey ? SNAP_MS * 10 : e.altKey ? 10 : SNAP_MS;

export function ScrubField({
	label,
	value,
	onChange,
	onCommit,
	onCancel,
	min = 0,
	from,
	disabled,
}: {
	label: string;
	/** ms */
	value: number;
	/** Live, on every drag move that changes the value. */
	onChange: (ms: number) => void;
	/** Once: drag release, Enter, or blur. */
	onCommit: (ms: number) => void;
	/** Esc: the caller restores the original. */
	onCancel?: () => void;
	min?: number;
	/** The code's own value; an edit shows it as "was". */
	from?: number;
	disabled?: boolean;
}) {
	const [live, setLive] = useState<number | null>(null);
	const [draft, setDraft] = useState<string | null>(null);
	const ref = useRef<HTMLSpanElement>(null);
	// Enter unmounts the input, which can blur it: one close per edit.
	const closed = useRef(false);
	const refocus = useRef(false);
	const shown = live ?? value;
	const edited = from !== undefined && Math.abs(shown - from) > 1;

	useEffect(() => {
		if (draft !== null || !refocus.current) return;
		refocus.current = false;
		ref.current?.focus();
	}, [draft]);

	const edit = () => {
		closed.current = false;
		setDraft(draftOf(value));
	};

	const finish = (commit: boolean, focus = false) => {
		if (closed.current || draft === null) return;
		closed.current = true;
		refocus.current = focus;
		setDraft(null);
		if (!commit) return onCancel?.();
		const ms = parseSeconds(draft);
		if (ms === null) return;
		const next = Math.max(min, ms);
		if (Math.abs(next - value) >= 1) onCommit(next);
	};

	const startScrub = (e: ReactPointerEvent<HTMLSpanElement>) => {
		if (e.button !== 0 || disabled) return;
		e.preventDefault();
		e.stopPropagation();
		e.currentTarget.focus();
		const x0 = e.clientX;
		const start = value;
		let to = start;
		let moved = false;
		let fired = false;
		let release = () => {};
		follow(
			e,
			ev => {
				const dx = ev.clientX - x0;
				if (!moved && Math.abs(dx) < CLICK_PX) return;
				if (!moved) release = grab();
				moved = true;
				const next = scrubTo(start, dx, ev, min);
				if (next === to) return;
				to = next;
				fired = true;
				setLive(next);
				onChange(next);
			},
			cancelled => {
				release();
				setLive(null);
				if (cancelled) return fired ? onCancel?.() : undefined;
				if (!moved) return edit();
				if (to !== start) onCommit(to);
				else if (fired) onCancel?.();
			}
		);
	};

	const handleKey = (e: ReactKeyboardEvent<HTMLSpanElement>) => {
		if (disabled) return;
		if (e.key === 'Enter') {
			e.preventDefault();
			return edit();
		}
		const dir = arrow(e);
		if (!dir) return;
		e.preventDefault();
		const next = Math.max(min, value + dir * step(e));
		if (next !== value) onCommit(next);
	};

	const handleInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Enter') return finish(true, true);
		if (e.key === 'Escape') {
			e.stopPropagation();
			return finish(false, true);
		}
		const dir = arrow(e);
		if (!dir || draft === null) return;
		e.preventDefault();
		const base = parseSeconds(draft) ?? value;
		setDraft(draftOf(Math.max(min, base + dir * step(e))));
	};

	return (
		<span className='flex min-w-0 items-baseline gap-1.5'>
			<span className='text-muted-foreground'>{label}</span>
			{disabled ? (
				<span className='font-mono tabular-nums'>{secs(shown)}s</span>
			) : draft !== null ? (
				<input
					aria-label={label}
					autoFocus
					value={draft}
					onChange={e => setDraft(e.target.value)}
					onFocus={e => e.target.select()}
					onBlur={() => finish(true)}
					onKeyDown={handleInputKey}
					spellCheck={false}
					className='bg-background rounded-sm px-0.5 font-mono text-sky-400 tabular-nums ring-1 ring-sky-400/60 outline-none'
					style={{ width: `${Math.max(draft.length, 3) + 1}ch` }}
				/>
			) : (
				<span
					ref={ref}
					role='spinbutton'
					tabIndex={0}
					aria-label={label}
					aria-valuenow={shown}
					aria-valuemin={min}
					aria-valuetext={`${secs(shown)} seconds`}
					onPointerDown={startScrub}
					onKeyDown={handleKey}
					className='cursor-ew-resize rounded-sm font-mono text-sky-400 tabular-nums underline decoration-dotted underline-offset-2 outline-none select-none focus-visible:ring-1 focus-visible:ring-sky-400/60'
				>
					{secs(shown)}s
				</span>
			)}
			{edited && (
				<span className='text-muted-foreground/70 font-mono tabular-nums'>
					was {secs(from)}
				</span>
			)}
		</span>
	);
}

/* ── pointer ───────────────────────────────────────────────────────── */

/** Page-wide ew-resize and no text selection while a scrub runs; returns the undo. */
export function grab() {
	const root = document.documentElement.style;
	const body = document.body.style;
	const [cursor, select] = [root.cursor, body.userSelect];
	root.cursor = 'ew-resize';
	body.userSelect = 'none';
	return () => {
		root.cursor = cursor;
		body.userSelect = select;
	};
}

/** timeline.tsx's follow(), plus Esc: ends the capture as cancelled. */
export function follow(
	e: ReactPointerEvent<HTMLElement>,
	onMove: (ev: PointerEvent) => void,
	onEnd: (cancelled: boolean) => void
) {
	const el = e.currentTarget;
	const id = e.pointerId;
	let cancelled = false;
	const stop = () => {
		if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
		else handleEnd();
	};
	const handleMove = (ev: PointerEvent) => {
		if (ev.buttons & 1) return onMove(ev);
		stop();
	};
	const handleKey = (ev: KeyboardEvent) => {
		if (ev.key !== 'Escape') return;
		ev.preventDefault();
		ev.stopPropagation();
		cancelled = true;
		stop();
	};
	const handleEnd = () => {
		el.removeEventListener('pointermove', handleMove);
		el.removeEventListener('lostpointercapture', handleEnd);
		removeEventListener('keydown', handleKey, true);
		onEnd(cancelled);
	};
	el.setPointerCapture(id);
	el.addEventListener('pointermove', handleMove);
	el.addEventListener('lostpointercapture', handleEnd);
	addEventListener('keydown', handleKey, true);
}

/* ── ValueField ────────────────────────────────────────────────────── */

const NUMERIC = /^\s*(-?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*)\s*$/i;

/** Units per px of drag: fine for unitless values up to 1 (opacity, scale). */
const valueStep = (n: number, unit: string) =>
	!unit && Math.abs(n) <= 1 ? 0.01 : unit === 'em' || unit === 'rem' ? 0.01 : 1;

const decimals = (step: number) => Math.max(0, -Math.floor(Math.log10(step)));

export function ValueField({
	label,
	value,
	onChange,
	onCommit,
	onCancel,
	disabled,
}: {
	label: string;
	value: string;
	/** Live, on every drag move that changes the value. */
	onChange: (value: string) => void;
	/** Once: drag release, Enter, or blur. */
	onCommit: (value: string) => void;
	/** Esc: the caller restores the original. */
	onCancel?: () => void;
	disabled?: boolean;
}) {
	const [live, setLive] = useState<string | null>(null);
	const [draft, setDraft] = useState<string | null>(null);
	// Enter unmounts the input, which can blur it: one close per edit.
	const closed = useRef(false);
	const shown = live ?? value;
	const number = NUMERIC.exec(value);

	const edit = () => {
		closed.current = false;
		setDraft(value);
	};

	const finish = (commit: boolean) => {
		if (closed.current || draft === null) return;
		closed.current = true;
		setDraft(null);
		if (!commit) return onCancel?.();
		const next = draft.trim();
		if (next && next !== value) onCommit(next);
	};

	const startScrub = (e: ReactPointerEvent<HTMLSpanElement>) => {
		if (e.button !== 0 || disabled) return;
		e.preventDefault();
		e.stopPropagation();
		if (!number) return edit();
		const x0 = e.clientX;
		const start = Number(number[1]);
		const unit = number[2];
		const base = valueStep(start, unit);
		let to = value;
		let moved = false;
		let release = () => {};
		follow(
			e,
			ev => {
				const dx = ev.clientX - x0;
				if (!moved && Math.abs(dx) < CLICK_PX) return;
				if (!moved) release = grab();
				moved = true;
				const step = base * (ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1);
				const n = +(start + dx * step).toFixed(decimals(step));
				const next = `${n}${unit}`;
				if (next === to) return;
				to = next;
				setLive(next);
				onChange(next);
			},
			cancelled => {
				release();
				setLive(null);
				if (cancelled) return moved ? onCancel?.() : undefined;
				if (!moved) return edit();
				if (to !== value) onCommit(to);
			}
		);
	};

	const handleInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Enter') return finish(true);
		if (e.key !== 'Escape') return;
		e.stopPropagation();
		finish(false);
	};

	if (disabled)
		return <span className='truncate font-mono tabular-nums'>{shown}</span>;
	if (draft !== null)
		return (
			<input
				aria-label={label}
				autoFocus
				value={draft}
				onChange={e => setDraft(e.target.value)}
				onFocus={e => e.target.select()}
				onBlur={() => finish(true)}
				onKeyDown={handleInputKey}
				spellCheck={false}
				className='bg-background min-w-0 rounded-sm px-0.5 font-mono text-sky-400 tabular-nums ring-1 ring-sky-400/60 outline-none'
				style={{ width: `${Math.max(draft.length, 3) + 1}ch` }}
			/>
		);
	return (
		<span
			role='button'
			tabIndex={0}
			aria-label={`${label}: ${shown}`}
			title={number ? 'Drag to change, click to type' : 'Click to type'}
			onPointerDown={startScrub}
			onKeyDown={e => {
				if (e.key !== 'Enter') return;
				e.preventDefault();
				edit();
			}}
			className={cn(
				'truncate rounded-sm font-mono text-sky-400 tabular-nums underline decoration-dotted underline-offset-2 outline-none select-none focus-visible:ring-1 focus-visible:ring-sky-400/60',
				number ? 'cursor-ew-resize' : 'cursor-text'
			)}
		>
			{shown}
		</span>
	);
}
