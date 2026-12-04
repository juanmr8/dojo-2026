/* The hero's contract: the server HTML is the finished frame (text,
   images, semantics), and the entrance is one timeline with the
   headline's MaskIn nested in it, cleaned up without touching the
   strip's layout. Motion itself is judged by eye in the Tuner. */

import { act, render } from '@testing-library/react';
import gsap from 'gsap';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Tweakit } from './_tweakit-stub';
import { CONTROLS } from './controls';
import { HomeHero } from './home-hero';
import { STRIP } from './strip';

const { registered } = vi.hoisted(() => ({
	registered: [] as unknown[],
}));

vi.mock('gsap/ScrollTrigger', () => ({
	ScrollTrigger: {
		name: 'ScrollTrigger',
		register() {},
		create(vars: unknown) {
			return { vars, kill() {}, refresh() {} };
		},
	},
}));

// The stub's fromGsap drops the timeline; keep it so the test can read it.
vi.mock('@juan/tweakit', async importOriginal => {
	const real = await importOriginal<typeof import('./_tweakit-stub')>();
	return {
		...real,
		fromGsap: (tl: unknown) => {
			registered.push(tl);
			return real.fromGsap(tl);
		},
	};
});

const hero = (
	<Tweakit controls={CONTROLS}>
		<HomeHero />
	</Tweakit>
);
/** Flush TypeSplit's readiness (fonts, line measure), as its own tests do. */
const settle = () => act(async () => {});
const lastTimeline = () => {
	const tl = registered[registered.length - 1];
	if (!(tl instanceof gsap.core.Timeline)) throw new Error('no timeline');
	return tl;
};

describe('server HTML', () => {
	const html = renderToString(hero);

	it('carries the headline once, in an h1, waiting for its effect', () => {
		// Whole only in the screen-reader copy; the visible copy is split.
		expect(html.match(/Juan Mora Romero is a creative/g)).toHaveLength(1);
		expect(html).toMatch(/<h1[^>]*data-pending/);
	});

	it('names the featured image and hides the ghosts from assistive tech', () => {
		expect(html).toContain('alt="Villiers: an open printed book');
		const ghosts = STRIP.filter(img => !img.featured).length;
		expect(html.match(/aria-hidden="true" class="home-hero__img/g)).toHaveLength(ghosts);
	});

	it('shows the finished frame: no start state written by CSS', () => {
		expect(html).not.toMatch(/clip-path|scaleX|translate/);
	});
});

describe('entrance', () => {
	beforeEach(() => {
		registered.length = 0;
	});

	it('is one timeline, with the headline nested in it', async () => {
		render(hero);
		await settle();
		const nested = lastTimeline()
			.getChildren(false, false, true)
			.filter(c => c instanceof gsap.core.Timeline);
		expect(nested).toHaveLength(1);
	});

	it('cleanup keeps the strip layout (inline custom props)', async () => {
		const { container, unmount } = render(hero);
		await settle();
		const item = container.querySelector<HTMLElement>('.home-hero__img');
		unmount();
		expect(item?.style.getPropertyValue('--x')).not.toBe('');
	});
});
