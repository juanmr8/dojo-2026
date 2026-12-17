/* Dark grain, the post pass over the whole frame. A few tiles of black
   pixels with random per-pixel alpha are rendered once; each frame one
   of them is laid over the canvas as a repeating pattern at a random
   offset, so the grain boils without being generated per frame.

   Blend: plain 'source-over'. Black at alpha a darkens every pixel by
   a share a: it speckles the white mass hard (255 → down to ~190 at
   the defaults) and only nudges the #121212 page deeper, never lifts
   it. 'multiply' with grey tiles was the other candidate, and is the
   same maths (base × (1 − a + a·g) is black at alpha a·(1 − g)), so it
   buys nothing over the cheapest composite. */

/** Side of one grain tile, px. */
const SIZE = 256;
/** Tiles rendered at mount; a frame picks one at random. */
const VARIANTS = 4;

export type GrainValues = { grainAlpha: number; grainSize: number };

function renderTile(): HTMLCanvasElement | null {
	const tile = document.createElement('canvas');
	tile.width = SIZE;
	tile.height = SIZE;
	const pen = tile.getContext('2d');
	if (!pen) return null;
	const image = pen.createImageData(SIZE, SIZE);
	const { data } = image;
	// Black, with the grain in the alpha channel (RGB stays 0).
	for (let i = 3; i < data.length; i += 4) {
		data[i] = Math.floor(Math.random() * 256);
	}
	pen.putImageData(image, 0, 0);
	return tile;
}

/** The grain for one canvas: its patterns, made once. */
export function createGrain(pen: CanvasRenderingContext2D) {
	const patterns = Array.from({ length: VARIANTS }, renderTile)
		.map(tile => (tile ? pen.createPattern(tile, 'repeat') : null))
		.filter(pattern => pattern !== null);
	const place = new DOMMatrix();

	/** Lay the grain over the frame (CSS px), then put the pen back. */
	const draw = (width: number, height: number, v: GrainValues) => {
		const pattern = patterns[Math.floor(Math.random() * patterns.length)];
		if (!pattern || v.grainAlpha <= 0) return;
		place.a = v.grainSize;
		place.d = v.grainSize;
		place.e = Math.random() * SIZE * v.grainSize;
		place.f = Math.random() * SIZE * v.grainSize;
		pattern.setTransform(place);
		pen.imageSmoothingEnabled = false;
		pen.globalAlpha = v.grainAlpha;
		pen.fillStyle = pattern;
		pen.fillRect(0, 0, width, height);
		pen.globalAlpha = 1;
		pen.imageSmoothingEnabled = true;
	};

	return { draw };
}
