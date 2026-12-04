/* The image strip, measured off the Figma frame (node 249:1402, 1728
   wide). Every number is in frame px: `x` is the image's left edge
   relative to the featured image (the column the nav links and the
   caption values share), `y` its drop from the strip's top. The page
   multiplies them by --s, the strip's scale per breakpoint
   (globals.css), so the strip keeps its proportions at any width. */

export type StripImage = {
	src: string;
	alt: string;
	x: number;
	y: number;
	w: number;
	h: number;
	featured?: boolean;
};

/** Height of the strip in frame px: the featured image's bottom edge. */
export const STRIP_HEIGHT = 474;

export const STRIP: readonly StripImage[] = [
	{ src: '/images/strip-interior.webp', alt: '', x: -771.45, y: 0, w: 204.58, h: 136.41 },
	{ src: '/images/strip-reeds.webp', alt: '', x: -548.8, y: 1.74, w: 233.81, h: 295.89 },
	{ src: '/images/strip-car-mountains.webp', alt: '', x: -296.58, y: 1.74, w: 277.51, h: 167.82 },
	{
		src: '/images/villiers-book.webp',
		alt: 'Villiers: an open printed book on a white table, red tabs on its pages',
		x: 0,
		y: 1.96,
		w: 377.63,
		h: 472.04,
		featured: true,
	},
	{ src: '/images/strip-woman-seated.webp', alt: '', x: 396.59, y: 1.74, w: 197.28, h: 295.92 },
	{ src: '/images/strip-interior.webp', alt: '', x: 615.76, y: 0, w: 204.58, h: 136.41 },
	{ src: '/images/strip-gallery-wall.webp', alt: '', x: 831.51, y: 0, w: 337.39, h: 193.11 },
];
