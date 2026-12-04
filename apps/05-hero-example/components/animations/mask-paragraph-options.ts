/* Plain module, no directive: a server component importing a value from a "use client" module
   gets a client reference, not the object. Edit the constants here, never the JSX. */

import type { RefObject } from "react";
import type { Transition } from "@/components/animations/typesplit";

type Watch = {
  start?: string;
  end?: string;
  markers?: boolean;
  /** Element to watch; defaults to the paragraph itself. */
  ref?: RefObject<HTMLElement | null>;
  /** A selector for the nearest ANCESTOR to watch instead: `ref` for server components, which cannot hold one. */
  within?: string;
};

export type Trigger =
  | { type: "load" }
  | ({ type: "in-view"; once?: boolean } & Watch)
  | ({ type: "scrub"; scrub?: number | boolean } & Watch);

export type MaskParagraphOptions = {
  /** Stagger is per line. `delay` is required so a stack can add its beat to it. */
  transition: Transition & { delay: number };
  /** Where the words start, in percent of the line height below. */
  rise: number;
  /** How far the mask reaches past the line box, in em. */
  bleed: number;
  trigger: Trigger;
};

/* The tuned values. Edit here, never in JSX. The rise keeps the words clear of the bleed until they move. */
export const MASK_PARAGRAPH: MaskParagraphOptions = {
  transition: {
    delay: 0.15,
    duration: 0.75,
    stagger: 0.08,
    ease: "power3.out",
  },
  rise: 125,
  bleed: 0.15,
  trigger: { type: "in-view", start: "top 85%", once: true },
};

/* SEQUENCE: every piece watches the nearest `[data-reveal-sequence]` and waits its turn, slot n starting n × STEP after the first.
   STEP is about two lines of the per-line stagger, so the cascade carries across the gap instead of restarting. */
export const SEQUENCE = {
  attribute: "data-reveal-sequence",
  step: 0.15,
} as const;

function inSequence(slot: number): MaskParagraphOptions {
  return {
    ...MASK_PARAGRAPH,
    transition: {
      ...MASK_PARAGRAPH.transition,
      delay: MASK_PARAGRAPH.transition.delay + slot * SEQUENCE.step,
    },
    trigger: {
      ...(MASK_PARAGRAPH.trigger as Extract<Trigger, { type: "in-view" }>),
      within: `[${SEQUENCE.attribute}]`,
    },
  };
}

/* A hero paragraph, played from first paint in CSS at `delay` s (load-rise.ts, heroSequence). */
function load(delay: number): MaskParagraphOptions {
  return {
    ...MASK_PARAGRAPH,
    transition: { ...MASK_PARAGRAPH.transition, delay },
    trigger: { type: "load" },
  };
}

/* The project's flavours: inView, load(at()) for a hero, inSequence(i) (see SEQUENCE). */
export const STENROSETS = {
  inView: MASK_PARAGRAPH,
  inSequence,
  load,
};
