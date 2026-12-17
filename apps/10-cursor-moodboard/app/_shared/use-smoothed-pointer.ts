/* A pointer smoothed by gsap.quickTo, one per axis, remade only when
   the lag value changes. Used inside a page's `start`. */

import gsap from 'gsap';

import type { Point } from './lattice';

/** The lens glide's ease: quick to leave, long to land. */
const EASE = 'power3.out';

export function smoothedPointer(at: Point, lagOf: () => number) {
	const smooth = { ...at };
	let lag = Number.NaN;
	let toX: gsap.QuickToFunc | null = null;
	let toY: gsap.QuickToFunc | null = null;
	const follow = (to: Point) => {
		const next = lagOf();
		if (!toX || !toY || next !== lag) {
			lag = next;
			toX = gsap.quickTo(smooth, 'x', { duration: lag, ease: EASE });
			toY = gsap.quickTo(smooth, 'y', { duration: lag, ease: EASE });
		}
		toX(to.x);
		toY(to.y);
	};
	return { smooth, follow };
}
