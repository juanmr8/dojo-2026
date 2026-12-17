/* Value noise in three dimensions, pure and deterministic. Every
   integer lattice point gets a random value from the lattice hash
   (lattice.ts); a sample is the trilinear blend of the eight corners
   around it, weighted by a smoothstep so the field has no creases at
   the cell edges. Two axes are space, the third is time: sliding along
   it morphs the pattern in place instead of scrolling it. Value noise,
   not simplex: cheaper, and its blockier character suits a ragged
   mask. */

import { hash } from './lattice';

/** Third hash input apart from the lattice's own picks (0–6). */
const SALT = 101;

/** Smoothstep: 0 → 0, 1 → 1, flat at both ends. */
const fade = (t: number) => t * t * (3 - 2 * t);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A random value in [-1, 1] at an integer point. */
const corner = (x: number, y: number, z: number) =>
	hash(x, y, z * 131 + SALT) * 2 - 1;

/** Noise in [-1, 1] at (x, y, z); one unit is one noise cell. */
export function valueNoise(x: number, y: number, z: number): number {
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const z0 = Math.floor(z);
	const u = fade(x - x0);
	const v = fade(y - y0);
	const w = fade(z - z0);
	const near = mix(
		mix(corner(x0, y0, z0), corner(x0 + 1, y0, z0), u),
		mix(corner(x0, y0 + 1, z0), corner(x0 + 1, y0 + 1, z0), u),
		v
	);
	const far = mix(
		mix(corner(x0, y0, z0 + 1), corner(x0 + 1, y0, z0 + 1), u),
		mix(corner(x0, y0 + 1, z0 + 1), corner(x0 + 1, y0 + 1, z0 + 1), u),
		v
	);
	return mix(near, far, w);
}

/** The same noise, for many samples over one patch at one time: the
    corners under the patch are hashed once per frame into a buffer
    instead of eight times per sample, and every sample equals
    valueNoise at the same point. `cover` sets the patch (noise units,
    inclusive) and the time; `at` samples inside it. */
export function createNoisePatch() {
	let corners = new Float32Array(0);
	let fromX = 0;
	let fromY = 0;
	let span = 0;
	let rows = 0;
	let z0 = 0;
	let w = 0;

	const cover = (
		minX: number,
		minY: number,
		maxX: number,
		maxY: number,
		z: number
	) => {
		fromX = Math.floor(minX);
		fromY = Math.floor(minY);
		span = Math.floor(maxX) - fromX + 2;
		rows = Math.floor(maxY) - fromY + 2;
		z0 = Math.floor(z);
		w = fade(z - z0);
		const size = span * rows;
		if (corners.length < size * 2) corners = new Float32Array(size * 2);
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < span; i++) {
				const k = j * span + i;
				corners[k] = corner(fromX + i, fromY + j, z0);
				corners[size + k] = corner(fromX + i, fromY + j, z0 + 1);
			}
		}
	};

	/** Noise in [-1, 1] at (x, y), inside the covered patch. */
	const at = (x: number, y: number): number => {
		const x0 = Math.floor(x);
		const y0 = Math.floor(y);
		const u = fade(x - x0);
		const v = fade(y - y0);
		const size = span * rows;
		const k = (y0 - fromY) * span + (x0 - fromX);
		const c = (offset: number) => corners[offset] ?? 0;
		const near = mix(
			mix(c(k), c(k + 1), u),
			mix(c(k + span), c(k + span + 1), u),
			v
		);
		const far = mix(
			mix(c(size + k), c(size + k + 1), u),
			mix(c(size + k + span), c(size + k + span + 1), u),
			v
		);
		return mix(near, far, w);
	};

	return { cover, at };
}
