"use client";
// Client because it measures the DOM and runs GSAP.

/* MaskIn: each line rises out of its own mask; the root must split ["line", "word"].
   The mask is `clip-path: inset(-bleed)`, not `overflow: hidden`: a clip at the line box shaves descenders; clip-path bleeds without touching layout.
   `rise` defaults to 125% so words start clear of the 0.15em bleed: nothing peeks before it moves. */

import gsap from "gsap";
import { useLayoutEffect } from "react";
import { useDriver } from "@/components/animations/typesplit/driver";
import {
  TRANSITION_DEFAULTS,
  useStable,
  type Transition,
  type TweenOverrides,
} from "@/components/animations/typesplit/transition";
import { useTargets } from "@/components/animations/typesplit/use-targets";

export type MaskInVisuals = {
  /** Where the words start, in percent of the line height below their place. */
  rise?: number;
  /** How far the mask reaches past the line box, in em. Keeps descenders. */
  bleed?: number;
};

export type MaskInProps = MaskInVisuals &
  Transition & {
    /** Merged last into each line's tween; wins over everything. */
    vars?: TweenOverrides;
    /** Receives the timeline once built, for scrubbing or sequencing. */
    onTimeline?: (tl: gsap.core.Timeline | null) => void;
  };

export function MaskIn({
  rise = 125,
  bleed = 0.15,
  delay = TRANSITION_DEFAULTS.delay,
  duration = TRANSITION_DEFAULTS.duration,
  stagger: staggerProp = TRANSITION_DEFAULTS.stagger,
  ease = TRANSITION_DEFAULTS.ease,
  vars: varsProp,
  onTimeline,
}: MaskInProps) {
  const lines = useTargets("line");
  const { attach } = useDriver();
  const stagger = useStable(staggerProp);
  const vars = useStable(varsProp);

  useLayoutEffect(() => {
    if (!lines?.length) return;

    const words = lines.map((line) =>
      Array.from(line.querySelectorAll<HTMLElement>('[data-unit="word"]')),
    );
    const moving = words.flat();
    // Stagger is per line; distribute() reads the number and object forms.
    const offset = gsap.utils.distribute(stagger);

    gsap.set(lines, { clipPath: `inset(-${bleed}em)` });
    const tl = gsap.timeline({
      paused: true,
      onComplete: () => gsap.set(moving, { willChange: "auto" }),
    });
    words.forEach((lineWords, i) => {
      if (!lineWords.length) return;
      tl.fromTo(
        lineWords,
        { yPercent: rise, willChange: "transform", ...vars?.from },
        { yPercent: 0, duration, ease, ...vars?.to },
        delay + offset(i, lines[i], lines),
      );
    });
    const detach = attach(tl);
    onTimeline?.(tl);

    return () => {
      onTimeline?.(null);
      detach();
      tl.kill();
      gsap.set(moving, { clearProps: "all" });
      gsap.set(lines, { clearProps: "clipPath" });
    };
  }, [
    lines,
    rise,
    bleed,
    delay,
    duration,
    stagger,
    ease,
    vars,
    attach,
    onTimeline,
  ]);

  return null;
}
