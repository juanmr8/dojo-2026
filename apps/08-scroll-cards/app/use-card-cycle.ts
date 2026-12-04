'use client';

import type { Values } from '@juan/tweakit';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, type RefObject } from 'react';
import type { CONTROLS } from './controls';
import { advanceStart, moveEase, pose, riseEase, turnsFor } from './stack';

/** One scrubbed timeline, one ScrollTrigger over the stage. Each turn
    the front card dips down past the stack, drops to the bottom of the
    z order at the low point (the cards behind keep their order among
    themselves, so only the leaving card's z moves mid-turn), and rises with a bounce into the back
    slot; the cards behind move up a place meanwhile. Rebuilt whenever
    the Tuner's values change; reverted (timeline, trigger and inline
    styles) on cleanup. Reduced motion builds nothing: the stack rests
    as the artboard draws it. */
export function useCardCycle(
	root: RefObject<HTMLElement | null>,
	values: Values<typeof CONTROLS>
) {
	useEffect(() => {
		const stage = root.current;
		if (!stage) return;
		gsap.registerPlugin(ScrollTrigger);

		const mm = gsap.matchMedia(stage);
		mm.add('(prefers-reduced-motion: no-preference)', () => {
			const cards = gsap.utils.toArray<HTMLElement>('[data-card]', stage);
			const n = cards.length;
			const v = values;
			const tl = gsap.timeline({
				defaults: { ease: moveEase(v) },
				scrollTrigger: {
					trigger: stage,
					start: 'top top',
					end: 'bottom bottom',
					scrub: v.scrub > 0 ? v.scrub : true,
				},
			});

			cards.forEach((card, i) =>
				tl.set(card, { ...pose(i, v), zIndex: n - i }, 0)
			);

			for (let turn = 0; turn < turnsFor(n); turn++) {
				const leaving = cards[turn % n];
				const low = turn + v.dipShare;
				tl.to(
					leaving,
					{ yPercent: pose(0, v).yPercent + v.dipDepth, duration: v.dipShare },
					turn
				);
				tl.set(leaving, { zIndex: 0 }, low);
				tl.to(
					leaving,
					{ ...pose(n - 1, v), duration: 1 - v.dipShare, ease: riseEase(v) },
					low
				);

				for (let depth = 1; depth < n; depth++) {
					const card = cards[(turn + depth) % n];
					const start = turn + advanceStart(depth, v);
					tl.to(card, { ...pose(depth - 1, v), duration: turn + 1 - start }, start);
				}
				// The new order, written once the turn lands: depth d sits at n − d.
				cards.forEach((card, i) =>
					tl.set(card, { zIndex: n - ((i - turn - 1 + n) % n) }, turn + 1)
				);
			}
		});

		return () => mm.revert();
	}, [root, values]);
}
