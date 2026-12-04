'use client';

// Plumbing only. Canvas, resize, pointer, frame loop, drawing, HUD.
// The maths lives in ./gallery-math.ts and that file is yours.
//
// Read it in this order: state → resize → tick → draw → pointer handlers.
// Every frame the loop asks your maths "given where I'm standing (pan),
// what rectangles do I draw?" and then draws them. That's the whole app.

import { useEffect, useRef } from 'react';
import { CLUSTER, PIECES } from './gallery-data';
import {
	clusterScale,
	dragBy,
	instances,
	stepPan,
	wrapCoord,
	type Pan,
} from './gallery-math';

export function InfiniteGallery() {
	// React only gives us the two DOM nodes. After that React is out of the
	// picture: no state, no re-renders. The canvas is driven by hand.
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const hudRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		const hud = hudRef.current;
		if (!canvas || !hud) return;
		// ctx is the pen. fillRect, strokeRect, fillText: every pixel on
		// screen comes from calling methods on this object.
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		// The only state. Everything on screen is derived from it each frame.
		// x, y: where you are standing, in design units (the cluster's units).
		// vx, vy: how fast you're still sliding, design units per ms. Stage 6.
		const pan: Pan = { x: 0, y: 0, vx: 0, vy: 0 };

		// Canvas size in CSS pixels. Measured in resize(), passed into your maths.
		let width = 0;
		let height = 0;
		// Device pixel ratio. 2 on a retina screen: the canvas buffer is twice
		// the CSS size so the rectangles come out crisp.
		let dpr = 1;

		// Pointer bookkeeping. Where the finger was last frame, and when, so
		// move() can compute how far it travelled (dx, dy) and how fast (dt).
		let dragging = false;
		let lastX = 0;
		let lastY = 0;
		let lastMove = 0;

		// Frame-loop bookkeeping. lastFrame gives dt between frames; raf is the
		// handle so the loop can be cancelled when the component unmounts.
		let lastFrame = 0;
		let raf = 0;

		// Make the canvas fill the window. Buffer in device pixels, CSS size in
		// CSS pixels. Runs once at start and again whenever the window resizes.
		function resize() {
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			width = window.innerWidth;
			height = window.innerHeight;
			canvas!.width = Math.round(width * dpr);
			canvas!.height = Math.round(height * dpr);
			canvas!.style.width = `${width}px`;
			canvas!.style.height = `${height}px`;
		}

		// One frame of drawing. Pure consumer of your maths.
		function draw() {
			// Keep the offset inside one tile before anyone reads it. (Stage 4.
			// Until then wrapCoord returns v unchanged and this does nothing.)
			pan.x = wrapCoord(pan.x, CLUSTER.w);
			pan.y = wrapCoord(pan.y, CLUSTER.h);

			// Ask your maths. scale: pixels per design unit. list: the
			// rectangles to draw, already in screen pixels.
			const scale = clusterScale(width);
			const list = instances(width, height, pan);

			// Reset the pen: scale by dpr so we can keep thinking in CSS pixels,
			// then wipe last frame.
			ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx!.clearRect(0, 0, width, height);

			// Tile borders, one per repeat (i, j) that has a visible piece.
			// Dashed, so you can see where one tile ends and the next begins.
			const tiles = new Set(list.map((it) => `${it.i},${it.j}`));
			ctx!.setLineDash([6, 6]);
			ctx!.strokeStyle = 'rgba(255,255,255,0.25)';
			ctx!.lineWidth = 1;
			for (const key of tiles) {
				const [i, j] = key.split(',').map(Number);
				// Same formula you write for pieces, applied to the tile corner:
				// (where it is minus where I'm standing) times scale.
				ctx!.strokeRect(
					(i * CLUSTER.w - pan.x) * scale,
					(j * CLUSTER.h - pan.y) * scale,
					CLUSTER.w * scale,
					CLUSTER.h * scale,
				);
			}
			ctx!.setLineDash([]);

			// The pieces. A filled rectangle plus a label: piece id and which
			// repeat it belongs to.
			ctx!.font = '14px ui-monospace, monospace';
			ctx!.textBaseline = 'top';
			for (const it of list) {
				const piece = PIECES[it.index];
				ctx!.fillStyle = piece.color;
				ctx!.fillRect(it.left, it.top, it.w, it.h);
				ctx!.fillStyle = 'rgba(0,0,0,0.55)';
				ctx!.fillText(`#${piece.id}  i${it.i} j${it.j}`, it.left + 10, it.top + 10);
			}

			// The HUD, so you can watch the numbers while you drag.
			hud!.textContent =
				`offset ${Math.round(pan.x)}, ${Math.round(pan.y)}   ` +
				`speed ${pan.vx.toFixed(2)}, ${pan.vy.toFixed(2)}   ` +
				`copies drawn ${list.length}`;
		}

		// The frame loop. Runs ~60 times a second forever (no parking here,
		// the real Lab parks when idle). dt is milliseconds since last frame,
		// capped at 50 so a stalled tab doesn't produce one giant jump.
		function tick(now: number) {
			const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
			lastFrame = now;
			// When the finger is up, let momentum carry the pan (stage 6).
			if (!dragging) stepPan(pan, dt);
			draw();
			raf = requestAnimationFrame(tick);
		}

		// Finger down: start a drag, remember where and when.
		// setPointerCapture keeps the events coming even if the pointer
		// leaves the canvas mid-drag.
		function down(e: PointerEvent) {
			dragging = true;
			lastX = e.clientX;
			lastY = e.clientY;
			lastMove = e.timeStamp;
			canvas!.setPointerCapture(e.pointerId);
		}

		// Finger moves: how far since last time (dx, dy in screen pixels) and
		// how long it took (dt in ms), then hand that to your maths. Your
		// dragBy turns screen pixels into design units and moves pan.
		function move(e: PointerEvent) {
			if (!dragging) return;
			const dx = e.clientX - lastX;
			const dy = e.clientY - lastY;
			const dt = Math.max(e.timeStamp - lastMove, 1);
			lastX = e.clientX;
			lastY = e.clientY;
			lastMove = e.timeStamp;
			dragBy(pan, dx, dy, dt, clusterScale(width));
		}

		// Finger up: stop dragging. From here tick() calls stepPan each frame.
		function up(e: PointerEvent) {
			dragging = false;
			canvas!.releasePointerCapture(e.pointerId);
		}

		// Wire everything up and start the loop.
		resize();
		window.addEventListener('resize', resize);
		canvas.addEventListener('pointerdown', down);
		canvas.addEventListener('pointermove', move);
		canvas.addEventListener('pointerup', up);
		canvas.addEventListener('pointercancel', up);
		raf = requestAnimationFrame(tick);

		// Cleanup when the component unmounts: stop the loop, drop listeners.
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('resize', resize);
			canvas.removeEventListener('pointerdown', down);
			canvas.removeEventListener('pointermove', move);
			canvas.removeEventListener('pointerup', up);
			canvas.removeEventListener('pointercancel', up);
		};
	}, []);

	return (
		<>
			{/* Full-screen canvas. touch-none stops the browser scrolling while
			    you drag; select-none stops text selection on double-click. */}
			<canvas
				ref={canvasRef}
				className="fixed inset-0 block cursor-grab touch-none select-none bg-neutral-900 active:cursor-grabbing"
			/>
			{/* HUD, top-left. pointer-events-none so it never steals a drag. */}
			<div
				ref={hudRef}
				className="pointer-events-none fixed top-3 left-3 rounded bg-black/60 px-3 py-1.5 font-mono text-xs text-white"
			/>
		</>
	);
}
