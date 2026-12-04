"use client";
// Client because it measures the DOM and runs GSAP.

/* InView: plays the effects it wraps when the trigger (the TypeSplit root, or `trigger`) enters the viewport.
   once (default) plays on enter only; once={false} reverses on leaving back above `start`. */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { TypeSplitContext } from "@/components/animations/typesplit/context";
import { DriverContext, type Driver } from "@/components/animations/typesplit/driver";

gsap.registerPlugin(ScrollTrigger);

export type InViewProps = {
  /** ScrollTrigger syntax: "<trigger edge> <viewport edge>". */
  start?: string;
  end?: string;
  /** Play once (default), or reverse on leaving back above start. */
  once?: boolean;
  /** ScrollTrigger's dev lines showing where start and end sit. */
  markers?: boolean;
  /** Element to watch; defaults to the TypeSplit root. */
  trigger?: RefObject<HTMLElement | null>;
  /** Watch the root's nearest ancestor matching this selector instead —
      the server-component spelling of `trigger`. Falls back to the root. */
  within?: string;
  children: ReactNode;
};

export function InView({
  start = "top 85%",
  end = "bottom top",
  once = true,
  markers = false,
  trigger,
  within,
  children,
}: InViewProps) {
  const ctx = useContext(TypeSplitContext);
  if (!ctx) throw new Error("<InView> must be used inside <TypeSplit>");
  // `ready` flips in a re-render after mount, once the root's ref is set:
  // a child's layout effect runs before its parent's ref is attached.
  const { root, ready } = ctx;

  const timelines = useRef(new Set<gsap.core.Timeline>());
  const active = useRef(false);

  const driver = useMemo<Driver>(
    () => ({
      attach: (tl) => {
        timelines.current.add(tl);
        // Re-attached while in view: catch up.
        if (active.current) tl.play();
        return () => {
          timelines.current.delete(tl);
        };
      },
    }),
    [],
  );

  useLayoutEffect(() => {
    const el =
      trigger?.current ??
      (within ? root.current?.parentElement?.closest<HTMLElement>(within) : null) ??
      root.current;
    if (!ready || !el) return;

    const st = ScrollTrigger.create({
      trigger: el,
      start,
      end,
      markers,
      onEnter: () => {
        active.current = true;
        timelines.current.forEach((tl) => tl.play());
      },
      onLeaveBack: () => {
        if (once) return;
        active.current = false;
        timelines.current.forEach((tl) => tl.reverse());
      },
    });

    return () => st.kill();
  }, [ready, root, trigger, within, start, end, once, markers]);

  return (
    <DriverContext.Provider value={driver}>{children}</DriverContext.Provider>
  );
}
