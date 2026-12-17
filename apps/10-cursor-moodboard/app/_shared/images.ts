/* The photo set in public/images: 01–08 portrait, 09–16 landscape,
   17–20 square. The aspect sets each photo's box so nothing crops. */

export type Photo = { src: string; aspect: number };

const PORTRAIT = 600 / 800;
const LANDSCAPE = 800 / 600;
const SQUARE = 1;

const aspectOf = (n: number) => {
	if (n <= 8) return PORTRAIT;
	if (n <= 16) return LANDSCAPE;
	return SQUARE;
};

export const PHOTOS: readonly Photo[] = Array.from({ length: 20 }, (_, i) => ({
	src: `/images/${String(i + 1).padStart(2, '0')}.jpg`,
	aspect: aspectOf(i + 1),
}));
