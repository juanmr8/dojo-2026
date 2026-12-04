"use client";
// Client because it measures the DOM and runs GSAP.

/* BlurTitle: the blur-in title in its flavours (load, in-view, scrub); tuned values in BLUR_TITLE (blur-title-options.ts).
   `options` overrides per instance: top-level keys are replaced, `transition` keys merge. */

import type { CSSProperties, ReactNode } from "react";
import {
  BLUR_TITLE,
  type BlurTitleOptions,
  type Trigger,
} from "@/components/animations/blur-title-options";
import {
  BlurIn,
  InView,
  Scrub,
  TypeSplit,
  type TypeSplitProps,
} from "@/components/animations/typesplit";

export type {
  BlurTitleOptions,
  Trigger,
} from "@/components/animations/blur-title-options";

export type BlurTitleProps = Pick<
  TypeSplitProps,
  "text" | "as" | "id" | "className"
> & {
  options?: Partial<BlurTitleOptions>;
};

export function BlurTitle({
  text,
  as,
  id,
  className,
  options,
}: BlurTitleProps) {
  const o: BlurTitleOptions = {
    ...BLUR_TITLE,
    ...options,
    transition: { ...BLUR_TITLE.transition, ...options?.transition },
  };

  // Load runs in CSS (src/styles/choreography/blur-title.css): it starts on first paint, not after hydration.
  if (o.trigger.type === "load") {
    return (
      <TypeSplit
        as={as}
        id={id}
        text={text}
        split={["word"]}
        className={`blur-title-load ${className ?? ""}`}
        vars={loadVars(o)}
      />
    );
  }

  return (
    <TypeSplit
      as={as}
      id={id}
      text={text}
      split={["word"]}
      className={className}
    >
      {drive(
        o.trigger,
        <BlurIn {...o.transition} blur={o.blur} rise={o.rise} />,
      )}
    </TypeSplit>
  );
}

/** The tuned values as the custom properties the CSS keyframes read. */
function loadVars({ blur, rise, transition }: BlurTitleOptions) {
  const stagger =
    typeof transition.stagger === "number" ? transition.stagger : 0;
  return {
    "--blur-title-blur": `${blur}px`,
    "--blur-title-rise": `${rise}px`,
    "--blur-title-delay": `${transition.delay ?? 0}s`,
    "--blur-title-duration": `${transition.duration}s`,
    "--blur-title-stagger": `${stagger}s`,
  } as CSSProperties;
}

function drive(trigger: Trigger, effect: ReactNode) {
  switch (trigger.type) {
    case "load":
      return effect; // unreachable: load renders in CSS above
    case "in-view": {
      const { start, end, once, markers, ref } = trigger;
      return (
        <InView
          start={start}
          end={end}
          once={once}
          markers={markers}
          trigger={ref}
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
