/**
 * 12-column grid helpers; the grid itself is CSS custom properties in src/styles/grid.css.
 * Only correct on an element whose containing block is full page width: `--col` is built on 100%, resolved where used.
 */

/** Design canvas the artboards were drawn on. */
export const CANVAS_WIDTH = 1728;

/** Width of an N-column span, gutters included. */
export function colSpan(n: number): string {
  return `calc(var(--col) * ${n} + var(--grid-gutter) * ${n - 1})`;
}

/** Distance from the page edge to the left edge of column N (1-indexed). */
export function colStart(n: number): string {
  return `calc(var(--grid-margin) + (var(--col) + var(--grid-gutter)) * ${n - 1})`;
}

/**
 * A design-canvas pixel value as a fraction of the viewport, so a measurement
 * taken straight off the Figma frame scales instead of freezing at 1728px.
 */
export function fluid(px: number): string {
  return `${((px / CANVAS_WIDTH) * 100).toFixed(4)}vw`;
}
