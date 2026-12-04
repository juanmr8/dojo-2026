/* The stack's maths, no React, no DOM: where a card sits at each depth
   and how a turn eases. Depth 0 is the front. */

import type { Values } from '@juan/tweakit';
import type { CONTROLS } from './controls';

type Tuned = Values<typeof CONTROLS>;

/** Each depth's tilt (deg), from the artboard: the front card straight,
    the second 1.29° (967:1008), the third −5.37° (967:995). */
export const TILTS = [0, 1.29, -5.37] as const;

export type Pose = { rotation: number; scale: number; yPercent: number };

export const tiltAt = (depth: number): number => TILTS[depth % TILTS.length];

/** Where a card rests at `depth`. At the defaults this is the artboard. */
export function pose(depth: number, v: Tuned): Pose {
	return {
		rotation: tiltAt(depth),
		scale: 1 - depth * v.scaleStep,
		yPercent: depth * v.depthOffset,
	};
}

/** Turns in the scroll: every card but the last takes the front once
    and goes to the back, so the scroll ends on the last testimonial. */
export const turnsFor = (count: number): number => Math.max(count - 1, 0);

/** Scroll height of the stage: one pinned screen plus every turn. */
export const stageHeight = (count: number, turnLength: number): string =>
	`calc(100svh + ${turnsFor(count) * turnLength}vh)`;

export const moveEase = (v: Tuned): string => `power${v.easePower}.inOut`;

/** The rise into the back: a back.out overshoot when bouncing, else a
    plain power out. */
export const riseEase = (v: Tuned): string =>
	v.bounce ? `back.out(${v.overshoot})` : `power${v.easePower}.out`;

/** When, inside a turn, the card at `depth` (≥ 1) starts moving up a
    place: the advance delay plus a stagger per step back, kept inside
    the turn so it never collides with the next one. */
export const advanceStart = (depth: number, v: Tuned): number =>
	Math.min(v.advanceDelay + (depth - 1) * v.stagger, 0.95);
