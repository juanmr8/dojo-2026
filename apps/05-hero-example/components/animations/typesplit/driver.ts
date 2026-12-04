import { createContext, useContext } from "react";

/* Driver: decides *when* an effect's paused timeline plays, reverses or scrubs; no driver in the tree means "play now".
   Only the contract lives here, so effects and drivers never import each other. */

export type Driver = {
  /** Hand over a paused timeline. Returns the function that takes it back. */
  attach: (tl: gsap.core.Timeline) => () => void;
};

const playNow: Driver = {
  attach: (tl) => {
    tl.play();
    return () => {};
  },
};

export const DriverContext = createContext<Driver>(playNow);

export function useDriver(): Driver {
  return useContext(DriverContext);
}
