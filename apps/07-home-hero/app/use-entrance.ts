'use client';

/* ─────────────────────────────────────────────────────────────────────
   useEntrance — the one load timeline for the hero. Builds every tween
   from the Tuner's values, hands the timeline to the Tuner (Play, Pause,
   scrub) and rebuilds it when a value moves.

   The headline's MaskIn (typesplit) builds its own paused timeline and
   hands it to whatever driver is above it. The driver this hook returns
   nests that timeline into the hero's at `headlineAt`, so the whole
   entrance is still one timeline the scrub bar drives end to end.

   Targets are the root's [data-entrance] nodes:
   rule | bleed-rule | nav | feature | feature-img | ghost | caption.
   ──────────────────────────────────────────────────────────────────── */

import { fromGsap, type TunerApi, type Values } from '@juan/tweakit';
import gsap from 'gsap';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import type { Driver } from '@/typesplit';
import type { CONTROLS } from './controls';

type Target =
	| 'rule'
	| 'bleed-rule'
	| 'nav'
	| 'feature'
	| 'feature-img'
	| 'ghost'
	| 'caption';

/** Everything the timeline writes inline, cleared on rebuild. Never
    'all': the strip images carry their layout as inline custom props. */
const CLEAR = 'transform,opacity,clipPath,willChange';

const REDUCED = '(prefers-reduced-motion: reduce)';

const prefersReducedMotion = () =>
	typeof window.matchMedia === 'function' &&
	window.matchMedia(REDUCED).matches;

/** Put the headline's timeline on the hero's, from its first frame. */
function nest(
	tl: gsap.core.Timeline,
	child: gsap.core.Timeline,
	at: number
) {
	child.paused(false).totalProgress(0);
	tl.add(child, at);
}

export function useEntrance(
	root: RefObject<HTMLElement | null>,
	values: Values<typeof CONTROLS>,
	register: TunerApi['register']
): Driver {
	const master = useRef<gsap.core.Timeline | null>(null);
	const headline = useRef<gsap.core.Timeline | null>(null);
	const headlineAt = useRef(0);

	const driver = useMemo<Driver>(
		() => ({
			attach: child => {
				headline.current = child;
				if (master.current) nest(master.current, child, headlineAt.current);
				return () => {
					master.current?.remove(child);
					if (headline.current === child) headline.current = null;
				};
			},
		}),
		[]
	);

	useLayoutEffect(() => {
		const el = root.current;
		if (!el || prefersReducedMotion()) return;

		const q = (t: Target) =>
			Array.from(el.querySelectorAll<HTMLElement>(`[data-entrance="${t}"]`));
		const v = values;
		const ease = `power${v.easePower}.out`;
		const t0 = v.startDelay;
		headlineAt.current = t0 + v.headlineAt;

		const tl = gsap.timeline({ paused: true });

		// The frame: both rules draw from their left end.
		tl.fromTo(
			q('rule'),
			{ scaleX: 0, willChange: 'transform' },
			{ scaleX: 1, duration: v.ruleDuration, ease },
			t0
		);
		tl.fromTo(
			q('bleed-rule'),
			{ scaleX: 0, willChange: 'transform' },
			{ scaleX: 1, duration: v.ruleDuration, ease },
			t0 + v.bleedRuleAt
		);

		tl.fromTo(
			q('nav'),
			{ y: v.navY, opacity: 0, willChange: 'transform, opacity' },
			{ y: 0, opacity: 1, duration: v.navDuration, stagger: v.navStagger, ease },
			t0 + v.navAt
		);

		// The work: the featured frame opens, the picture settles inside it.
		tl.fromTo(
			q('feature'),
			{
				clipPath: v.featureFromTop ? 'inset(0% 0% 100% 0%)' : 'inset(100% 0% 0% 0%)',
				willChange: 'clip-path',
			},
			{ clipPath: 'inset(0% 0% 0% 0%)', duration: v.featureDuration, ease },
			t0 + v.featureAt
		);
		tl.fromTo(
			q('feature-img'),
			{ scale: v.featureScale, willChange: 'transform' },
			{ scale: 1, duration: v.featureDuration, ease },
			t0 + v.featureAt
		);

		if (v.stripPlays) {
			tl.fromTo(
				q('ghost'),
				{ y: v.stripY, opacity: 0, willChange: 'transform, opacity' },
				{
					y: 0,
					opacity: 1,
					duration: v.stripDuration,
					stagger: {
						each: v.stripStagger,
						from: v.stripCentreOut ? 'center' : 'start',
					},
					ease,
				},
				t0 + v.stripAt
			);
		}

		tl.fromTo(
			q('caption'),
			{ y: v.captionY, opacity: 0, willChange: 'transform, opacity' },
			{
				y: 0,
				opacity: 1,
				duration: v.captionDuration,
				stagger: v.captionStagger,
				ease,
			},
			t0 + v.captionAt
		);

		if (headline.current) nest(tl, headline.current, headlineAt.current);

		const moved = el.querySelectorAll<HTMLElement>('[data-entrance]');
		tl.eventCallback('onComplete', () => {
			gsap.set(moved, { willChange: 'auto' });
		});

		master.current = tl;
		register(fromGsap(tl));
		tl.play();

		return () => {
			if (headline.current) tl.remove(headline.current);
			tl.kill();
			master.current = null;
			register(null);
			gsap.set(moved, { clearProps: CLEAR });
		};
	}, [root, values, register]);

	return driver;
}
