'use client';

/* ─────────────────────────────────────────────────────────────────────
   useCanvasField — the mount every page shares. Finds the surface's
   canvas, bails under prefers-reduced-motion (the canvas is hidden by
   CSS there), keeps the Tuner's values in a ref so a slider acts live
   without a remount, and runs the page's `start` inside one
   gsap.context. `start` is a module-level function (stable), adds its
   own ticker and listeners and returns their cleanup.
   ──────────────────────────────────────────────────────────────────── */

import { type TunerApi } from '@juan/tweakit';
import gsap from 'gsap';
import { type RefObject, useLayoutEffect, useRef } from 'react';

import { preload, prefersReducedMotion } from './canvas';

export type Field<V> = {
	canvas: HTMLCanvasElement;
	pen: CanvasRenderingContext2D;
	surface: HTMLElement;
	images: Map<string, HTMLImageElement>;
	/** The latest Tuner values; read inside the ticker. */
	live: RefObject<V>;
	register: TunerApi['register'];
};

export function useCanvasField<V>(
	root: RefObject<HTMLElement | null>,
	values: V,
	register: TunerApi['register'],
	start: (field: Field<V>) => () => void
) {
	const live = useRef(values);
	useLayoutEffect(() => {
		live.current = values;
	}, [values]);

	useLayoutEffect(() => {
		const surface = root.current;
		const canvas = surface?.querySelector('canvas');
		const pen = canvas?.getContext('2d');
		if (!surface || !canvas || !pen || prefersReducedMotion()) return;

		const images = preload();
		const ctx = gsap.context(() => {
			const stop = start({ canvas, pen, surface, images, live, register });
			return () => {
				stop();
				pen.clearRect(0, 0, canvas.width, canvas.height);
			};
		}, canvas);

		return () => {
			register(null);
			ctx.revert();
		};
	}, [root, register, start]);
}
