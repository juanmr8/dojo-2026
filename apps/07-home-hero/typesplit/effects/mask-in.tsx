'use client';

/* ─────────────────────────────────────────────────────────────────────
   MaskIn — each line rises out of its own mask. The line is the mask,
   its words are what move: the words of a line rise together, lines
   stagger. Headless: renders nothing, animates the TypeSplit lines.

   Lines only, so there is no `target` prop: a mask per word would be a
   different effect. The root must split lines and words:
   <TypeSplit text='…' split={['line', 'word']}><MaskIn /></TypeSplit>
   Without 'line' useTargets warns in dev and nothing animates.

   The mask is `clip-path: inset(-bleed)` set on each line, not
   `overflow: hidden`. A clip cut to the line box shaves the tails off
   g, j, p and y, and tight leading (leading-tight) pushes them further
   out of the box. clip-path paints only: the bleed reaches past the box
   without touching layout, where overflow would need padding plus a
   negative margin to fake the same room. The bottom edge is the mask;
   top and sides bleed too because nothing moves there, which spares
   accents and overhangs. `rise` defaults to 125% of the line height so
   the words start a quarter line below the box, clear of the 0.15em
   bleed even at leading-tight: nothing peeks before it moves.

   Same contract as BlurIn: timeline built paused in a layout effect,
   handed to the driver (none plays it now, InView on enter, Scrub on
   scroll). Rebuilds when an option changes and when the root rebuilds
   its lines on a width change, which replays it: known limitation.
   ──────────────────────────────────────────────────────────────────── */

import gsap from 'gsap';
import { useLayoutEffect } from 'react';
import { useDriver } from '../driver';
import {
	TRANSITION_DEFAULTS,
	useStable,
	type Transition,
	type TweenOverrides,
} from '../transition';
import { useTargets } from '../use-targets';

export type MaskInVisuals = {
	/** Where the words start, in percent of the line height below their place. */
	rise?: number;
	/** How far the mask reaches past the line box, in em. Keeps descenders. */
	bleed?: number;
};

export type MaskInProps = MaskInVisuals &
	Transition & {
		/** Merged last into each line's tween; wins over everything. */
		vars?: TweenOverrides;
		/** Receives the timeline once built, for scrubbing or sequencing. */
		onTimeline?: (tl: gsap.core.Timeline | null) => void;
	};

export function MaskIn({
	rise = 125,
	bleed = 0.15,
	delay = TRANSITION_DEFAULTS.delay,
	duration = TRANSITION_DEFAULTS.duration,
	stagger: staggerProp = TRANSITION_DEFAULTS.stagger,
	ease = TRANSITION_DEFAULTS.ease,
	vars: varsProp,
	onTimeline,
}: MaskInProps) {
	const lines = useTargets('line');
	const { attach } = useDriver();
	const stagger = useStable(staggerProp);
	const vars = useStable(varsProp);

	useLayoutEffect(() => {
		if (!lines?.length) return;

		const words = lines.map(line =>
			Array.from(line.querySelectorAll<HTMLElement>('[data-unit="word"]'))
		);
		const moving = words.flat();
		// Stagger is per line; distribute() reads the number and object forms.
		const offset = gsap.utils.distribute(stagger);

		gsap.set(lines, { clipPath: `inset(-${bleed}em)` });
		const tl = gsap.timeline({
			paused: true,
			onComplete: () => gsap.set(moving, { willChange: 'auto' }),
		});
		words.forEach((lineWords, i) => {
			if (!lineWords.length) return;
			tl.fromTo(
				lineWords,
				{ yPercent: rise, willChange: 'transform', ...vars?.from },
				{ yPercent: 0, duration, ease, ...vars?.to },
				delay + offset(i, lines[i], lines)
			);
		});
		const detach = attach(tl);
		onTimeline?.(tl);

		return () => {
			onTimeline?.(null);
			detach();
			tl.kill();
			gsap.set(moving, { clearProps: 'all' });
			gsap.set(lines, { clearProps: 'clipPath' });
		};
	}, [
		lines,
		rise,
		bleed,
		delay,
		duration,
		stagger,
		ease,
		vars,
		attach,
		onTimeline,
	]);

	return null;
}
