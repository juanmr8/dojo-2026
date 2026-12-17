/* The canvas renderer shared by the pages: photo preloading, pointer
   mapping, the frame's fit-and-clear, and one cover-cropped tile. */

import { PHOTOS } from './images';

import type { Point, Tile } from './lattice';

const REDUCED = '(prefers-reduced-motion: reduce)';

export const prefersReducedMotion = () =>
	typeof window.matchMedia === 'function' && window.matchMedia(REDUCED).matches;

/** Longest frame a page integrates, s: a tab coming back from the
    background must not fling the field. */
export const MAX_STEP = 0.1;

/** Decode every photo up front so no tile ever flashes in empty. */
export function preload(): Map<string, HTMLImageElement> {
	const images = new Map<string, HTMLImageElement>();
	for (const { src } of PHOTOS) {
		const img = new Image();
		img.src = src;
		img.decode().catch((error: unknown) => {
			console.warn(`moodboard: ${src} did not decode`, error);
		});
		images.set(src, img);
	}
	return images;
}

/** The pointer in the canvas's own pixels. The canvas is fixed to the
    viewport, but the Tuner may show the page in a scaled, offset stage,
    so client coordinates are mapped through its box. */
export function toLocal(canvas: HTMLCanvasElement, e: PointerEvent): Point {
	const box = canvas.getBoundingClientRect();
	const scale = box.width / canvas.offsetWidth || 1;
	return {
		x: (e.clientX - box.left) / scale,
		y: (e.clientY - box.top) / scale,
	};
}

/** Size the backing store to the box at the device ratio, then clear.
    Returns the box in CSS pixels. */
export function beginFrame(
	canvas: HTMLCanvasElement,
	pen: CanvasRenderingContext2D
) {
	const width = canvas.offsetWidth;
	const height = canvas.offsetHeight;
	const ratio = window.devicePixelRatio || 1;
	if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
		canvas.width = width * ratio;
		canvas.height = height * ratio;
	}
	pen.setTransform(ratio, 0, 0, ratio, 0, 0);
	pen.globalAlpha = 1;
	pen.clearRect(0, 0, width, height);
	return { width, height };
}

/** Draw a tile's photo cover-cropped into its box, scaled about its
    centre, at its alpha. Skips a tile that is invisible or not decoded. */
export function drawTile(
	pen: CanvasRenderingContext2D,
	images: Map<string, HTMLImageElement>,
	tile: Tile
) {
	const img = images.get(tile.src);
	if (tile.alpha <= 0 || !img?.complete || !img.naturalWidth) return;
	const w = tile.width * tile.scale;
	const h = tile.height * tile.scale;
	const fit = Math.max(
		tile.width / img.naturalWidth,
		tile.height / img.naturalHeight
	);
	const sw = tile.width / fit;
	const sh = tile.height / fit;
	pen.globalAlpha = tile.alpha;
	pen.drawImage(
		img,
		(img.naturalWidth - sw) / 2,
		(img.naturalHeight - sh) / 2,
		sw,
		sh,
		tile.x - w / 2,
		tile.y - h / 2,
		w,
		h
	);
}
