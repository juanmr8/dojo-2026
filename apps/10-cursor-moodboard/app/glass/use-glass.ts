'use client';

/* ─────────────────────────────────────────────────────────────────────
   useGlass — glass (/glass): a WebGL2 page. The surface's canvas takes
   a webgl2 context instead of the 2D pen the other pages share
   (useCanvasField), so this hook is its sibling mount: the same bail
   under prefers-reduced-motion (the canvas is hidden by CSS there), the
   same live ref of the Tuner's values, the same gsap ticker and
   smoothed pointer (lensLag). The material and the mask are all in the
   shader (shader.ts); here, per frame, the values go in as uniforms.
   The lens opens (revealDuration) on the pointer's first move and
   closes (hideDuration) when it leaves the window; before the pointer
   ever arrives, only the ghost shows. A lost context stops the drawing
   and the restored one gets a fresh renderer.
   ──────────────────────────────────────────────────────────────────── */

import { type TunerApi, type Values } from '@juan/tweakit';
import gsap from 'gsap';
import { type RefObject, useLayoutEffect, useRef } from 'react';

import { prefersReducedMotion, toLocal } from '../_shared/canvas';
import { smoothedPointer } from '../_shared/use-smoothed-pointer';
import { type CONTROLS } from './controls';
import { createRenderer, type Frame } from './renderer';

type V = Values<typeof CONTROLS>;

/** The lens's opening and closing ease. */
const EASE = 'power2.out';
/** The grain's frame counter wraps here, before the hash loses bits. */
const FRAME_WRAP = 1024;

function start(
	canvas: HTMLCanvasElement,
	gl: WebGL2RenderingContext,
	surface: HTMLElement,
	live: RefObject<V>
) {
	let renderer: null | ReturnType<typeof createRenderer> = null;
	const make = () => {
		try {
			renderer = createRenderer(gl, canvas);
		} catch (error: unknown) {
			console.error(error);
			renderer = null;
		}
	};
	make();

	const lens = smoothedPointer({ x: 0, y: 0 }, () => live.current.lensLag);
	const frame: Frame = { time: 0, frame: 0, pointer: lens.smooth, presence: 0 };
	let lit = false;

	const tick = (time: number) => {
		frame.time = time;
		frame.frame = (frame.frame + 1) % FRAME_WRAP;
		renderer?.draw(live.current, frame);
	};
	gsap.ticker.add(tick);

	const open = (to: number, duration: number) => {
		gsap.to(frame, { presence: to, duration, ease: EASE, overwrite: true });
	};

	const handlePointerMove = (e: PointerEvent) => {
		const at = toLocal(canvas, e);
		lens.follow(at);
		if (lit) return;
		// Arrival: the lens opens under the pointer, not across the page.
		gsap.set(lens.smooth, at);
		lit = true;
		open(1, live.current.revealDuration);
	};
	const handlePointerLeave = () => {
		lit = false;
		open(0, live.current.hideDuration);
	};
	const handleContextLost = (e: Event) => {
		// Without preventDefault the browser never offers it back.
		e.preventDefault();
		renderer = null;
	};
	surface.addEventListener('pointermove', handlePointerMove);
	surface.addEventListener('pointerleave', handlePointerLeave);
	canvas.addEventListener('webglcontextlost', handleContextLost);
	canvas.addEventListener('webglcontextrestored', make);

	return () => {
		surface.removeEventListener('pointermove', handlePointerMove);
		surface.removeEventListener('pointerleave', handlePointerLeave);
		canvas.removeEventListener('webglcontextlost', handleContextLost);
		canvas.removeEventListener('webglcontextrestored', make);
		gsap.ticker.remove(tick);
		gsap.killTweensOf(frame);
		gsap.killTweensOf(lens.smooth);
		renderer?.dispose();
	};
}

export function useGlass(
	root: RefObject<HTMLElement | null>,
	values: V,
	register: TunerApi['register']
) {
	const live = useRef(values);
	useLayoutEffect(() => {
		live.current = values;
	}, [values]);

	useLayoutEffect(() => {
		const surface = root.current;
		const canvas = surface?.querySelector('canvas');
		const gl = canvas?.getContext('webgl2', { antialias: false });
		if (!surface || !canvas || !gl || prefersReducedMotion()) return;

		const stop = start(canvas, gl, surface, live);
		return () => {
			register(null);
			stop();
		};
	}, [root, register]);
}
