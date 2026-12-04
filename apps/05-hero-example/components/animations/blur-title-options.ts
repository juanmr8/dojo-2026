/* Plain module, no directive: a server component importing a value from a "use client" module
   gets a client reference, not the object. Edit the constants here, never the JSX. */

import type { RefObject } from "react";
import type { Transition } from "@/components/animations/typesplit";

type Watch = {
  start?: string;
  end?: string;
  markers?: boolean;
  /** Element to watch; defaults to the title itself. */
  ref?: RefObject<HTMLElement | null>;
};

export type Trigger =
  | { type: "load" }
  | ({ type: "in-view"; once?: boolean } & Watch)
  | ({ type: "scrub"; scrub?: number | boolean } & Watch);

export type BlurTitleOptions = {
  transition: Transition;
  /** Starting blur radius in px. */
  blur: number;
  /** Starting vertical offset in px; negative drops from above. */
  rise: number;
  trigger: Trigger;
};

/* The tuned values. The load flavour plays in CSS (src/styles/choreography/blur-title.css),
   which mirrors the ease as a cubic-bezier: change both. */
export const BLUR_TITLE: BlurTitleOptions = {
  transition: { delay: 0, duration: 1.1, stagger: 0.035, ease: "power1.out" },
  blur: 5,
  rise: -1,
  trigger: { type: "load" },
};

/* The project's flavours: load, the homepage hero's load with its wider word stagger (tuned on the timeline), and in-view played once, never reversed. */
export const STENROSETS = {
  load: BLUR_TITLE,
  hero: {
    ...BLUR_TITLE,
    transition: { ...BLUR_TITLE.transition, stagger: 0.13 },
  },
  inView: {
    ...BLUR_TITLE,
    trigger: { type: "in-view", start: "top 80%", once: true },
  },
} satisfies Record<string, BlurTitleOptions>;
