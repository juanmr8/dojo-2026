"use client";

import { useLenis } from "lenis/react";
import { useEffect } from "react";

/**
 * Holds the page still while the hero intro plays (styles/choreography/hero-intro.css).
 * The running `intro-slide` animation is the gate, so seen, below-lg and reduced-motion all fall through; `lenis.stop()` also clips the root via lenis.css, which covers keys and scrollbar.
 */
export function HeroIntroLock() {
  const lenis = useLenis();

  // Keyed on the instance: it is undefined on the first child effect and is recreated when the Lenis options change.
  useEffect(() => {
    if (!lenis) return;
    const slide = document
      .getAnimations()
      .find((a) => a instanceof CSSAnimation && a.animationName === "intro-slide");
    if (!slide) return;

    let active = true;
    lenis.stop();
    // `finished` rejects when the animation is cancelled (resize below lg); either way the lock lifts.
    slide.finished.catch(() => {}).finally(() => {
      if (active) lenis.start();
    });

    return () => {
      active = false;
      lenis.start();
    };
  }, [lenis]);

  return null;
}
