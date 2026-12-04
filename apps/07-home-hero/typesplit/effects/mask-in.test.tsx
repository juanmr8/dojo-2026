/* MaskIn's contract: the line is the mask, its words are what moves,
   lines stagger, the timeline waits for the driver and cleanup leaves
   the DOM as the root rendered it. jsdom has no layout, so the suite
   that needs several lines stubs the one measure TypeSplit reads. */

import { act, render } from '@testing-library/react';
import gsap from 'gsap';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { InView } from '../drivers/in-view';
import { Scrub } from '../drivers/scrub';
import { TypeSplit } from '../typesplit';
import { MaskIn, type MaskInProps } from './mask-in';

type Fake = { onEnter?: () => void; animation?: gsap.core.Timeline };
const { created } = vi.hoisted(() => ({ created: [] as Fake[] }));

vi.mock('gsap/ScrollTrigger', () => ({
	ScrollTrigger: {
		name: 'ScrollTrigger',
		register() {},
		create(vars: Fake) {
			created.push(vars);
			return { vars, kill() {}, refresh() {} };
		},
	},
}));

const TEXT = 'one two three four five';
const last = () => created[created.length - 1];
/** Flush the root's readiness: fonts, then the line measure (as typesplit.test). */
const settle = () => act(async () => {});
const tweensOf = (tl: gsap.core.Timeline) =>
	tl
		.getChildren()
		.filter((t): t is gsap.core.Tween => t instanceof gsap.core.Tween);

async function mount(
	driver: 'none' | 'in-view' | 'scrub',
	props: MaskInProps = {}
) {
	const onTimeline = vi.fn();
	const effect = <MaskIn onTimeline={onTimeline} {...props} />;
	const wrapped =
		driver === 'in-view' ? (
			<InView>{effect}</InView>
		) : driver === 'scrub' ? (
			<Scrub>{effect}</Scrub>
		) : (
			effect
		);
	const utils = render(
		<TypeSplit text={TEXT} split={['line', 'word']}>
			{wrapped}
		</TypeSplit>
	);
	await settle();
	const tl = onTimeline.mock.calls[0][0] as gsap.core.Timeline;
	const lines = Array.from(
		utils.container.querySelectorAll<HTMLElement>('[data-unit="line"]')
	);
	const words = Array.from(
		utils.container.querySelectorAll<HTMLElement>('[data-unit="word"]')
	);
	return { ...utils, tl, lines, words };
}

describe('MaskIn', () => {
	it('each line carries the clip, bleeding past the box by `bleed` em', async () => {
		const { lines } = await mount('in-view', { bleed: 0.2 });
		expect(lines).toHaveLength(1);
		expect(lines[0].style.clipPath).toBe('inset(-0.2em)');
	});

	it('under a waiting driver: words sit `rise` below, will-change on words only', async () => {
		const { tl, lines, words } = await mount('in-view', { rise: 130 });
		words.forEach(w => {
			expect(w.style.transform).toContain('130%');
			expect(w.style.willChange).toBe('transform');
		});
		expect(lines[0].style.willChange).toBe('');
		expect(tl.paused()).toBe(true);
		expect(tl.progress()).toBe(0);
	});

	it('with no driver: the timeline is playing right after mount', async () => {
		const { tl } = await mount('none');
		expect(tl.paused()).toBe(false);
	});

	it('InView plays it on enter', async () => {
		const { tl } = await mount('in-view');
		act(() => last().onEnter?.());
		expect(tl.paused()).toBe(false);
	});

	it('Scrub puts it on the master timeline the ScrollTrigger drives', async () => {
		const { tl } = await mount('scrub');
		expect(tl.parent).toBe(last().animation);
	});

	it('cleanup leaves no inline styles on lines or words', async () => {
		const { lines, words, rerender } = await mount('in-view');
		rerender(<TypeSplit text={TEXT} split={['line', 'word']} />);
		await settle();
		[...lines, ...words].forEach(el =>
			expect(el.getAttribute('style') ?? '').toBe('')
		);
	});

	it('warns in dev and animates nothing when the root did not split lines', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const onTimeline = vi.fn();
		render(
			<TypeSplit text={TEXT} split={['word']}>
				<MaskIn onTimeline={onTimeline} />
			</TypeSplit>
		);
		await settle();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('"line"'));
		expect(onTimeline).not.toHaveBeenCalled();
		warn.mockRestore();
	});
});

describe('MaskIn over several lines', () => {
	// Two words per line: TypeSplit measures lines by each word's offsetTop.
	const WORDS_PER_LINE = 2;
	const LINE_HEIGHT = 20;
	beforeAll(() => {
		vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(
			function (this: HTMLElement) {
				const index = Array.from(this.parentElement?.children ?? []).indexOf(
					this
				);
				return Math.floor(index / WORDS_PER_LINE) * LINE_HEIGHT;
			}
		);
	});
	afterAll(() => vi.restoreAllMocks());

	it("each line's words are one tween's targets, in reading order", async () => {
		const { tl, lines } = await mount('in-view');
		expect(lines.map(l => l.textContent?.trim())).toEqual([
			'one two',
			'three four',
			'five',
		]);
		const targets = tweensOf(tl).map(t => t.targets<HTMLElement>());
		expect(targets.map(group => group.map(w => w.textContent))).toEqual([
			['one', 'two'],
			['three', 'four'],
			['five'],
		]);
	});

	it('lines start `stagger` apart after `delay`, sharing duration', async () => {
		const { tl } = await mount('in-view', {
			delay: 0.2,
			stagger: 0.1,
			duration: 0.5,
		});
		const tweens = tweensOf(tl);
		expect(tweens).toHaveLength(3);
		[0.2, 0.3, 0.4].forEach((at, i) =>
			expect(tweens[i].startTime()).toBeCloseTo(at)
		);
		tweens.forEach(t => expect(t.duration()).toBe(0.5));
	});
});
