import { useEffect, useLayoutEffect } from "react";

/**
 * useLayoutEffect on the client, so the first measured value lands before paint (no pop on reload mid-section);
 * useEffect on the server, where there is no layout phase and useLayoutEffect warns.
 */
export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
