"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

import { INTRO_SEEN_ATTR } from "@/lib/hero-intro";

/**
 * Marks the hero intro as seen on the first client-side navigation (lib/hero-intro.ts).
 * Layout effect so the attribute lands before the new page paints; never set on the landing page, or a running intro is cut short.
 */
export function HeroIntroSeen() {
  const pathname = usePathname();
  const landedOn = useRef(pathname);

  useLayoutEffect(() => {
    if (pathname === landedOn.current) return;
    document.documentElement.setAttribute(INTRO_SEEN_ATTR, "");
  }, [pathname]);

  return null;
}
