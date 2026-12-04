import type { Values } from '@juan/tweakit';
import { describe, expect, it } from 'vitest';
import { CONTROLS } from './controls';
import {
	advanceStart,
	pose,
	riseEase,
	stageHeight,
	tiltAt,
	turnsFor,
} from './stack';

const defaults = Object.fromEntries(
	Object.entries(CONTROLS).map(([k, c]) => [
		k,
		typeof c === 'boolean' ? c : c.value,
	])
) as Values<typeof CONTROLS>;

describe('stack maths', () => {
	it('rests on the artboard at the defaults: tilts only', () => {
		expect([0, 1, 2].map(d => pose(d, defaults))).toEqual([
			{ rotation: 0, scale: 1, yPercent: 0 },
			{ rotation: 1.29, scale: 1, yPercent: 0 },
			{ rotation: -5.37, scale: 1, yPercent: 0 },
		]);
	});

	it('shrinks and offsets each step back', () => {
		const v = { ...defaults, scaleStep: 0.05, depthOffset: -4 };
		expect(pose(2, v)).toEqual({ rotation: -5.37, scale: 0.9, yPercent: -8 });
	});

	it('wraps the tilts past the artboard depth', () => {
		expect(tiltAt(3)).toBe(0);
	});

	it('turns every card but the last', () => {
		expect(turnsFor(3)).toBe(2);
		expect(turnsFor(0)).toBe(0);
		expect(stageHeight(3, 120)).toBe('calc(100svh + 240vh)');
	});

	it('bounces with back.out, else a plain power out', () => {
		expect(riseEase(defaults)).toBe('back.out(1.7)');
		expect(riseEase({ ...defaults, bounce: false })).toBe('power2.out');
	});

	it('keeps every advance inside its turn', () => {
		const v = { ...defaults, advanceDelay: 0.8, stagger: 0.3 };
		expect(advanceStart(1, v)).toBe(0.8);
		expect(advanceStart(2, v)).toBeLessThan(1);
	});
});
