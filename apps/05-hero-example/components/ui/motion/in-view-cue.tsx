"use client";

import {
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useInView, useReducedMotion, type UseInViewOptions } from "motion/react";

/**
 * InViewCue: stamps `data-button-cue` the first time the element scrolls into view, handing the moment to CSS
 * (src/styles/choreography/action-button.css). `data-cue-armed` lands at hydration and is where opening frames
 * hang, so no-JS and reduced-motion readers get the finished screen; reduced motion stamps neither.
 * The "use client" boundary is this file, so the section using it stays a server component.
 */

/* Containers only: a cue on a <p> or <a> would compete with content for the same box. */
type CueTag = "div" | "section" | "span" | "li" | "figure";

/* Held until the block is properly on screen; shared so a cue and its copy's reveal agree on when "in view" starts. */
const CUE_VIEW_OFFSET = "0px 0px -22% 0px";

/** True once on the client: useSyncExternalStore answers server-vs-client without an effect's cascading render. */
const NEVER = () => () => {};
const onClient = () => true;
const onServer = () => false;

interface InViewCueProps {
  children: ReactNode;
  /** Element to render as — carries the caller's grid placement classes. */
  as?: CueTag;
  id?: string;
  className?: string;
  style?: CSSProperties;
  /** When false, re-stamps every time the block re-enters the viewport. */
  once?: boolean;
  /** rootMargin for the in-view trigger. */
  viewOffset?: UseInViewOptions["margin"];
}

export function InViewCue({
  children,
  as: Tag = "div",
  id,
  className,
  style,
  once = true,
  viewOffset = CUE_VIEW_OFFSET,
}: InViewCueProps) {
  const containerRef = useRef<HTMLElement>(null);
  // null until Motion reads the media query; fall back to "motion is fine", as the browser does before JS.
  const prefersReducedMotion = useReducedMotion() ?? false;
  const inView = useInView(containerRef, { once, margin: viewOffset });

  // Post-hydration on purpose: the attribute asserts JavaScript ran, so it is absent from server HTML.
  const armed = useSyncExternalStore(NEVER, onClient, onServer) && !prefersReducedMotion;

  return (
    <Tag
      // `never` because Tag is a union and no single ref type satisfies every tag.
      ref={containerRef as never}
      id={id}
      className={className}
      style={style}
      // Empty string: the stylesheet matches on presence; `undefined` removes it.
      data-cue-armed={armed ? "" : undefined}
      data-button-cue={inView && !prefersReducedMotion ? "" : undefined}
    >
      {children}
    </Tag>
  );
}
