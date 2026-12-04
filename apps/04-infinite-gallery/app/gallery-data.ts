// The whole gallery is one tile, the Cluster, measured in design units.
// Pieces are placed by hand inside it. Nothing in this file ever moves.

// The cluster was laid out for a screen this wide. On any other screen
// every design unit becomes `width / DESIGN_WIDTH` pixels.
export const DESIGN_WIDTH = 1200;

// About two screens per axis, so a pan crosses fresh work for a while
// before the arrangement repeats.
export const CLUSTER = { w: 2400, h: 1800 };

export type Piece = {
	id: number;
	x: number; // design units, inside the cluster
	y: number;
	w: number;
	h: number;
	color: string;
};

export const PIECES: Piece[] = [
	{ id: 1, x: 80, y: 120, w: 420, h: 300, color: '#e5484d' },
	{ id: 2, x: 640, y: 60, w: 300, h: 420, color: '#f76b15' },
	{ id: 3, x: 1100, y: 200, w: 480, h: 280, color: '#ffc53d' },
	{ id: 4, x: 1760, y: 90, w: 360, h: 360, color: '#30a46c' },
	{ id: 5, x: 200, y: 640, w: 320, h: 440, color: '#0090ff' },
	{ id: 6, x: 760, y: 720, w: 540, h: 320, color: '#6e56cf' },
	{ id: 7, x: 1500, y: 640, w: 300, h: 300, color: '#e93d82' },
	{ id: 8, x: 1960, y: 760, w: 360, h: 480, color: '#12a594' },
	{ id: 9, x: 120, y: 1260, w: 500, h: 360, color: '#ab6400' },
	{ id: 10, x: 880, y: 1200, w: 380, h: 500, color: '#3e63dd' },
	{ id: 11, x: 1420, y: 1120, w: 420, h: 300, color: '#d6409f' },
	{ id: 12, x: 1980, y: 1360, w: 340, h: 340, color: '#5c7c2f' },
];
