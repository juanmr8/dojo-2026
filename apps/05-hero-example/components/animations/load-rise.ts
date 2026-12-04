/* LOAD RISE: the hero's text played from first paint in CSS (src/styles/choreography/load-rise.css), since a hero cannot wait for hydration.
   Plain module, no directive, so server components can call it. `.load-rise` needs a box that can move, never a bare inline span or link. */

import type { CSSProperties } from "react";
import { MASK_PARAGRAPH } from "@/components/animations/mask-paragraph-options";

/* The tuned values, in s: `lead` is when the first piece after the title starts, `step` the gap between pieces. */
export const HERO_SEQUENCE = {
  lead: 0.5,
  step: 0.1,
} as const;

/** Successive start times, in s: call once per piece, in reading order. */
export function heroSequence() {
  let slot = 0;
  return () => HERO_SEQUENCE.lead + slot++ * HERO_SEQUENCE.step;
}

/** The custom properties `.load-rise` (and the words of a load
    MaskParagraph) read. `stagger` spaces the --i rungs inside the piece. */
export function riseVars(delay: number, stagger = 0) {
  const { duration } = MASK_PARAGRAPH.transition;
  return {
    "--rise-distance": `${MASK_PARAGRAPH.rise}%`,
    "--rise-bleed": `${MASK_PARAGRAPH.bleed}em`,
    "--rise-duration": `${duration}s`,
    "--rise-delay": `${delay}s`,
    "--rise-stagger": `${stagger}s`,
    // A piece's own rung, so one inherited from an ancestor never shifts it;
    // words and crumbs set theirs on themselves.
    "--i": 0,
  } as CSSProperties;
}
