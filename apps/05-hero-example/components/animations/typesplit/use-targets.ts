import { useContext, useLayoutEffect, useState } from "react";
import { TypeSplitContext, type Level } from "@/components/animations/typesplit/context";

/* useTargets(level): the one way an effect gets its DOM nodes; null until the root is ready, then that level's nodes in order.
   Queried in a layout effect, not during render: the render where `ready` flips also wraps words into lines. */
export function useTargets(level: Level): HTMLElement[] | null {
  const ctx = useContext(TypeSplitContext);
  if (!ctx) {
    throw new Error("useTargets must be used inside <TypeSplit>");
  }
  if (process.env.NODE_ENV !== "production" && !ctx.split.includes(level)) {
    console.warn(
      `[TypeSplit] an effect targets "${level}" but the root only split ${JSON.stringify(ctx.split)}. Add it to the split prop.`,
    );
  }

  const { root, ready, generation } = ctx;
  const [targets, setTargets] = useState<HTMLElement[] | null>(null);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTargets(
      ready && root.current
        ? Array.from(
            root.current.querySelectorAll<HTMLElement>(
              `[data-unit="${level}"]`,
            ),
          )
        : null,
    );
    // generation is the signal that the DOM was rebuilt.
  }, [ready, generation, level, root]);
  return targets;
}
