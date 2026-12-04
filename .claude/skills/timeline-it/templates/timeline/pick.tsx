'use client';

/* Pick — point at the page to find a row. While on, a thin outline
   follows the element under the cursor (drawn in the panel's layer, like
   the flash) with the row it resolves to; a click selects that row and
   never reaches the piece (window capture phase, default prevented).
   The dev UI itself stays clickable. Esc, P or the button turn it off.
   Option/Alt+click does the same at any time, without the mode. Either
   way `onElement` hears the clicked element itself, row or not (the
   Tree unfolds down to it). */

import { useEffect, useRef, useState } from 'react';
import { DEV_UI, type Capture } from './capture';

/** Blocked while picking so the piece never hears the click. */
const SWALLOW = [
	'pointerdown',
	'pointerup',
	'mousedown',
	'mouseup',
	'click',
	'dblclick',
] as const;

// Crosshair everywhere but the dev UI; a rule, so nothing lands on the piece.
const CURSOR = `body, body :not(${DEV_UI}, :is(${DEV_UI}) *) { cursor: crosshair !important; }`;

const onPage = (t: EventTarget | null): t is Element =>
	t instanceof Element && !t.closest(DEV_UI);

/** First ancestor-or-self that a row animates (its target, or the element
    carrying the row's data-timeline name) picks the row. */
export function rowAt(el: Element, rows: Capture[]): Capture | null {
	for (let n: Element | null = el; n; n = n.parentElement) {
		const named = n.getAttribute('data-timeline');
		const row =
			rows.find(r => r.targets.includes(n as Element)) ??
			(named ? rows.find(r => r.name === named) : undefined);
		if (row) return row;
	}
	return null;
}

/** Option/Alt+click picks any time, no mode needed. The whole press is
    swallowed so the piece (or the browser's Option+click download) never
    sees it. */
export function useAltPick(
	rows: Capture[],
	onPick: (row: Capture) => void,
	enabled: boolean,
	onElement?: (el: Element) => void
) {
	const latest = useRef({ rows, onPick, onElement });
	useEffect(() => {
		latest.current = { rows, onPick, onElement };
	});

	useEffect(() => {
		if (!enabled) return;
		const swallow = (e: Event) => {
			if (!(e as MouseEvent).altKey || !onPage(e.target)) return;
			e.preventDefault();
			e.stopPropagation();
			if (e.type !== 'click') return;
			latest.current.onElement?.(e.target);
			const row = rowAt(e.target, latest.current.rows);
			if (row) latest.current.onPick(row);
		};
		SWALLOW.forEach(type => addEventListener(type, swallow, true));
		return () =>
			SWALLOW.forEach(type => removeEventListener(type, swallow, true));
	}, [enabled]);
}

export function PickLayer({
	rows,
	onPick,
	onExit,
	onElement,
}: {
	rows: Capture[];
	onPick: (row: Capture) => void;
	onExit: () => void;
	onElement?: (el: Element) => void;
}) {
	const [hover, setHover] = useState<Element | null>(null);
	const box = useRef<HTMLDivElement>(null);
	const latest = useRef({ rows, onPick, onExit, onElement });
	useEffect(() => {
		latest.current = { rows, onPick, onExit, onElement };
	});

	useEffect(() => {
		const handleMove = (e: PointerEvent) =>
			setHover(onPage(e.target) ? e.target : null);
		const swallow = (e: Event) => {
			if (!onPage(e.target)) return;
			e.preventDefault();
			e.stopPropagation();
			if (e.type !== 'click') return;
			latest.current.onElement?.(e.target);
			const row = rowAt(e.target, latest.current.rows);
			if (row) latest.current.onPick(row);
		};
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') latest.current.onExit();
		};
		addEventListener('pointermove', handleMove, true);
		addEventListener('keydown', handleKey);
		SWALLOW.forEach(type => addEventListener(type, swallow, true));
		return () => {
			removeEventListener('pointermove', handleMove, true);
			removeEventListener('keydown', handleKey);
			SWALLOW.forEach(type => removeEventListener(type, swallow, true));
		};
	}, []);

	// Re-measured every frame: the target may be moving, the page scrolling.
	useEffect(() => {
		if (!hover) return;
		let raf = 0;
		const tick = () => {
			const el = box.current;
			if (el) {
				const r = hover.getBoundingClientRect();
				el.style.transform = `translate(${r.left - 2}px, ${r.top - 2}px)`;
				el.style.width = `${r.width + 4}px`;
				el.style.height = `${r.height + 4}px`;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [hover]);

	const row = hover ? rowAt(hover, rows) : null;
	return (
		<>
			<style>{CURSOR}</style>
			{hover && (
				<div
					aria-hidden
					className='pointer-events-none fixed inset-0 z-2147483646'
				>
					<div
						ref={box}
						className={
							row
								? 'absolute top-0 left-0 rounded-[2px] border border-red-400'
								: 'absolute top-0 left-0 rounded-[2px] border border-dashed border-white/60'
						}
						style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.35)' }}
					>
						<span className='bg-background/90 text-foreground absolute bottom-full left-0 mb-1 rounded-sm px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap'>
							{row ? row.name : 'no animation here'}
						</span>
					</div>
				</div>
			)}
		</>
	);
}
