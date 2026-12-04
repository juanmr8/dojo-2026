"use client";
// Client because it measures the DOM and runs GSAP.

/* MaskParagraph: a paragraph whose lines rise out of their own masks (load, in-view, scrub); tuned values in MASK_PARAGRAPH (mask-paragraph-options.ts).
   `options` overrides per instance: top-level keys are replaced, `transition` keys merge. */

import type { ReactNode } from "react";
import { riseVars } from "@/components/animations/load-rise";
import {
  MASK_PARAGRAPH,
  type MaskParagraphOptions,
  type Trigger,
} from "@/components/animations/mask-paragraph-options";
import {
  InView,
  MaskIn,
  Scrub,
  TypeSplit,
  type TypeSplitProps,
} from "@/components/animations/typesplit";

export type {
  MaskParagraphOptions,
  Trigger,
} from "@/components/animations/mask-paragraph-options";

export type MaskParagraphProps = Pick<
  TypeSplitProps,
  "text" | "as" | "id" | "className"
> & {
  options?: Partial<MaskParagraphOptions>;
};

export function MaskParagraph({
  text,
  as = "p",
  id,
  className,
  options,
}: MaskParagraphProps) {
  const o: MaskParagraphOptions = {
    ...MASK_PARAGRAPH,
    ...options,
    transition: { ...MASK_PARAGRAPH.transition, ...options?.transition },
  };

  // Load runs in CSS (src/styles/choreography/load-rise.css) from first paint. Lines cannot be known on the
  // server, so each word is its own mask and takes its line's rung once measured (rungs="line").
  if (o.trigger.type === "load") {
    // CSS takes a plain gap in s; a GSAP stagger object has no CSS reading,
    // so it plays the paragraph whole.
    const { stagger } = o.transition;
    const perLine = typeof stagger === "number" ? stagger : 0;
    return (
      <TypeSplit
        as={as}
        id={id}
        text={text}
        split={["word"]}
        rungs="line"
        className={`load-rise-words ${className ?? ""}`}
        vars={riseVars(o.transition.delay, perLine)}
      />
    );
  }

  return (
    <TypeSplit
      as={as}
      id={id}
      text={text}
      split={["line", "word"]}
      className={className}
    >
      {drive(
        o.trigger,
        <MaskIn {...o.transition} rise={o.rise} bleed={o.bleed} />,
      )}
    </TypeSplit>
  );
}

function drive(trigger: Trigger, effect: ReactNode) {
  switch (trigger.type) {
    case "load":
      return effect; // unreachable: load renders in CSS above
    case "in-view": {
      const { start, end, once, markers, ref, within } = trigger;
      return (
        <InView
          start={start}
          end={end}
          once={once}
          markers={markers}
          trigger={ref}
          within={within}
        >
          {effect}
        </InView>
      );
    }
    case "scrub": {
      const { start, end, scrub, markers, ref } = trigger;
      return (
        <Scrub
          start={start}
          end={end}
          scrub={scrub}
          markers={markers}
          trigger={ref}
        >
          {effect}
        </Scrub>
      );
    }
  }
}
