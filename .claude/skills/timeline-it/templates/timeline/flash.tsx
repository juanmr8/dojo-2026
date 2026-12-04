'use client';

/* Flash — a brief red outline over a row's target elements, so it is
   obvious what a row is touching. Drawn as fixed boxes in the panel's
   own layer and re-measured every frame (it follows a moving target);
   the piece's elements are only read, never styled. */

import { useCallback, useEffect, useRef, useState } from 'react';

const FLASH_MS = 1000;
const FADE_MS = 250;
const MAX_BOXES = 64;

/** Scroll the first target to the middle of what the dock leaves visible,
    unless it is already in there. The flash boxes follow it on the way. */
export function revealTargets(targets: Element[]) {
	const el = targets[0];
	if (!el) return;
	const dock = document.querySelector('[data-timeline-dock]');
	const bottom = dock?.getBoundingClientRect().top ?? innerHeight;
	const r = el.getBoundingClientRect();
	if (r.bottom > 0 && r.top < bottom) return;
	scrollBy({
		top: r.top - Math.max(0, (bottom - r.height) / 2),
		behavior: 'smooth',
	});
}

/** The row's own targets while they are in the DOM, else whatever carries its data-timeline name. */
export function resolveTargets(targets: Element[], name: string): Element[] {
	const live = targets.filter(t => t.isConnected);
	if (live.length) return live;
	try {
		return [
			...document.querySelectorAll(`[data-timeline="${CSS.escape(name)}"]`),
		];
	} catch (e) {
		console.warn('timeline: could not look up', name, e);
		return [];
	}
}

export function useFlash() {
	const [flash, setFlash] = useState<{ id: number; targets: Element[] } | null>(
		null
	);
	const show = useCallback((targets: Element[]) => {
		if (targets.length) setFlash({ id: performance.now(), targets });
	}, []);
	const clear = useCallback(() => setFlash(null), []);
	return { flash, show, clear };
}

export function FlashLayer({
	targets,
	onDone,
}: {
	targets: Element[];
	onDone: () => void;
}) {
	const boxes = useRef<(HTMLDivElement | null)[]>([]);
	useEffect(() => {
		const els = targets.slice(0, MAX_BOXES);
		const startedAt = performance.now();
		let raf = 0;
		const tick = () => {
			const t = performance.now() - startedAt;
			if (t >= FLASH_MS) return onDone();
			const opacity = Math.min(1, (FLASH_MS - t) / FADE_MS);
			els.forEach((el, i) => {
				const box = boxes.current[i];
				if (!box) return;
				const r = el.getBoundingClientRect();
				box.style.transform = `translate(${r.left - 3}px, ${r.top - 3}px)`;
				box.style.width = `${r.width + 6}px`;
				box.style.height = `${r.height + 6}px`;
				box.style.opacity = r.width || r.height ? String(opacity) : '0';
			});
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [targets, onDone]);

	return (
		<div aria-hidden className='pointer-events-none fixed inset-0 z-2147483646'>
			{targets.slice(0, MAX_BOXES).map((_, i) => (
				<div
					key={i}
					ref={el => {
						boxes.current[i] = el;
					}}
					className='absolute top-0 left-0 rounded-[3px] border-2 border-red-500 opacity-0 shadow-[0_0_0_1px_rgba(0,0,0,0.35),0_0_12px_rgba(239,68,68,0.45)]'
				/>
			))}
		</div>
	);
}
