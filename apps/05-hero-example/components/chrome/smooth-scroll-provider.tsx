"use client";

import { ReactLenis } from "lenis/react";
import { useReducedMotion } from "motion/react";

// Lenis' vendor stylesheet. Its `html.lenis { height: auto }` voids body's min-h-full;
// harmless while every page outgrows the viewport, fix with min-h-svh on the layout column if not.
import "lenis/dist/lenis.css";

/**
 * Sitewide smooth scrolling on the window (`root`, no wrapper element).
 * Native-scroll mode is load-bearing: a transform-based scroll would break position: sticky.
 * Reduced motion sets options rather than unmounting, which would remount the whole tree.
 */
export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // null until Motion reads the media query (always on the server); fall back to motion allowed.
  const prefersReducedMotion = useReducedMotion() ?? false;

  return (
    <ReactLenis
      root
      options={{
        // Off, Lenis stops intercepting the wheel and the browser scrolls natively.
        smoothWheel: !prefersReducedMotion,
        // Touch stays native: Lenis' docs warn syncTouch fights platform momentum.
        syncTouch: false,
        // An overflowing nested scroller (StickyAside) takes the wheel natively; otherwise Lenis scrolls the page.
        allowNestedScroll: true,
      }}
    >
      {children}
    </ReactLenis>
  );
}
