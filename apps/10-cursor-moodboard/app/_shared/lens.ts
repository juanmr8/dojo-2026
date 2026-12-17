/* Lens maths shared by the pages: how strongly a point at `distance`
   from the lens is lit, and the per-frame blend of an exponential
   approach. Pure. */

/** 1 inside `inner`, falling to 0 at `outer` with the given power. */
export function falloff(
	distance: number,
	inner: number,
	outer: number,
	power: number
): number {
	const near = Math.min(inner, outer);
	const far = Math.max(inner, outer, near + 1);
	const t = Math.min(1, Math.max(0, (distance - near) / (far - near)));
	return (1 - t) ** power;
}

/** The lens's shape: the share of CONTROLS every lens page has. */
export type LensShape = {
	lensInner: number;
	lensOuter: number;
	falloffPower: number;
	minScale: number;
};

/** The lens's share of a page's CONTROLS, for the drift and still pages. */
export type LensValues = LensShape & { edgeFade: number };

/** Scale a lens asks of a tile `distance` from its centre: full inside
    the inner radius, minScale at the outer, 0 past it. */
export function lensScale(distance: number, v: LensShape): number {
	if (distance >= Math.max(v.lensInner, v.lensOuter)) return 0;
	const f = falloff(distance, v.lensInner, v.lensOuter, v.falloffPower);
	return v.minScale + (1 - v.minScale) * f;
}

/** Alpha for a drawn scale: the edge fade read back from the scale, so
    a tile easing in or out fades with its size. Below minScale it is
    gone. */
export function edgeAlpha(scale: number, v: LensValues): number {
	if (scale <= v.minScale) return 0;
	if (v.edgeFade <= 0) return 1;
	return Math.min(1, (1 - lensDepth(scale, v)) / v.edgeFade);
}

/** How far out in the lens a drawn scale sits, read back from the
    scale (lensScale inverted): 0 at full size, inside the inner radius;
    1 at minScale, the outer radius, and below. An eased scale gives an
    eased depth. */
export function lensDepth(
	scale: number,
	v: Pick<LensShape, 'falloffPower' | 'minScale'>
): number {
	const lit = (scale - v.minScale) / Math.max(1e-6, 1 - v.minScale);
	return 1 - Math.min(1, Math.max(0, lit)) ** (1 / v.falloffPower);
}

/** Share of the way an exponential approach covers in `dt` s. */
export const blend = (dt: number, tau: number) =>
	1 - Math.exp(-dt / Math.max(1e-3, tau));
