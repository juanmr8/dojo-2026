"use client";
// Client because it measures the DOM and runs GSAP.

/* TypeSplit: the base of text manipulation; owns the markup and contracts every text effect needs, so an effect only animates.
   Split spans are aria-hidden beside a visually hidden copy; units start hidden only with scripting and no reduced motion (src/styles/choreography/typesplit.css).
   Only a 'line' split waits for document.fonts.ready: word and char splits do not depend on metrics, so a title never waits on the font. */

import {
  cloneElement,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ElementType,
  type FocusEvent,
  type ReactNode,
} from "react";
import { TypeSplitContext, type Level } from "@/components/animations/typesplit/context";
import { richWords } from "@/components/animations/typesplit/rich";
import { chars, type Word } from "@/components/animations/typesplit/tokenize";

type Tag =
  | "p"
  | "span"
  | "div"
  | "li"
  | "dd"
  | "dt"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6";

export type TypeSplitProps = {
  /** A string, or rich text: strings and inline elements (rich.ts). */
  text: ReactNode;
  as?: Tag;
  /** Carried onto the root: several headings here are aria-labelledby targets. */
  id?: string;
  split?: readonly Level[];
  className?: string;
  /** Effects. Headless components that call useTargets(level). */
  children?: ReactNode;
  /** CSS custom properties for a CSS-driven reveal (the one sanctioned
      style={} use). Words also carry a rung as --i: see `rungs`. */
  vars?: CSSProperties;
  /** What a word's --i counts in a CSS reveal: "word" its index; "line" its line's, written after
      layout with no re-render, so a running reveal keeps its elements. */
  rungs?: "word" | "line";
};

export function TypeSplit({
  text,
  as = "p",
  id,
  split = ["word"],
  className,
  children,
  vars,
  rungs = "word",
}: TypeSplitProps) {
  const root = useRef<HTMLElement>(null);
  const tokens = useMemo(() => richWords(text), [text]);
  const wantsChars = split.includes("char");
  const wantsLines = split.includes("line");

  const fontsReady = useFontsReady(wantsLines);
  const reducedMotion = useReducedMotion();
  const { lines, generation } = useLines(root, fontsReady && wantsLines);
  useLineRungs(root, !!vars && rungs === "line");

  const ready = fontsReady && (!wantsLines || lines !== null);

  const ctx = useMemo(
    () => ({ root, split, ready, generation }),
    [split, ready, generation],
  );

  // `joined`: inside an inline element (a link), the space after the word
  // rides in the word's own box as a no-break space, so the underline
  // under it moves with the word, behind the mask, never standing alone.
  const renderWord = (w: Word, key: number, joined = false) => (
    <span
      key={key}
      data-unit="word"
      className="inline-block"
      style={
        vars && rungs === "word" ? ({ "--i": key } as CSSProperties) : undefined
      }
    >
      {wantsChars
        ? chars(w.text).map((c, i) => (
            <span key={i} data-unit="char" className="inline-block">
              {c}
            </span>
          ))
        : w.text}
      {joined ? "\u00A0" : null}
    </span>
  );

  // Words and the spaces between them. Spaces stay plain text nodes so
  // the browser wraps and selects them as text, not as boxes. Rich text:
  // consecutive words in the same element at `depth` are rebuilt inside a
  // copy of it; the space after its last word falls outside, so an
  // underline never runs on into the gap.
  const renderRun = (
    run: Word[],
    offset: number,
    depth = 0,
  ): ReactNode[] => {
    const out: ReactNode[] = [];
    for (let i = 0; i < run.length; ) {
      const wrap = run[i].wraps?.[depth];
      if (!wrap) {
        const joined = depth > 0 && run[i].spaceAfter;
        out.push(renderWord(run[i], offset + i, joined));
        if (run[i].spaceAfter && !joined) out.push(" ");
        i++;
        continue;
      }
      let end = i + 1;
      while (end < run.length && run[end].wraps?.[depth] === wrap) end++;
      const inner = run
        .slice(i, end)
        .map((w, j, all) =>
          j === all.length - 1 ? { ...w, spaceAfter: false } : w,
        );
      const link = wrap.link >= 0;
      out.push(
        cloneElement(
          wrap.el,
          {
            key: `w${offset + i}`,
            // A copy: never a second id, never a second tab stop.
            id: undefined,
            ...(link && { tabIndex: -1, "data-link-part": wrap.link }),
          } as Record<string, unknown>,
          renderRun(inner, offset + i, depth + 1),
        ),
      );
      if (run[end - 1].spaceAfter) out.push(" ");
      i = end;
    }
    return out;
  };

  // Focus lives on the real link in the screen-reader copy; its visible
  // fragments show it. Links pair by source order (rich.ts, Wrap.link).
  const showFocus = (e: FocusEvent<HTMLElement>, on: boolean) => {
    const links = Array.from(e.currentTarget.querySelectorAll("a[href]"));
    const i = links.indexOf(e.target);
    if (i < 0) return;
    root.current
      ?.querySelectorAll(`[data-link-part="${i}"]`)
      .forEach((el) => el.toggleAttribute("data-focus", on));
  };

  const body =
    lines === null
      ? renderRun(tokens, 0)
      : lines.map((count, li) => {
          const start = lines.slice(0, li).reduce((a, b) => a + b, 0);
          return (
            <span key={li} data-unit="line" className="block">
              {renderRun(tokens.slice(start, start + count), start)}
            </span>
          );
        });

  // Widened so `ref` accepts the shared HTMLElement ref across all tags.
  const Tag = as as ElementType;

  return (
    <Tag
      ref={root}
      id={id}
      className={className}
      style={vars}
      // Pending only while an effect is waiting to take over: a CSS-driven
      // reveal has no effect children and must not be hidden behind it.
      data-pending={ready || !children ? undefined : ""}
    >
      {/* select-none: copying the page must yield the sentence once. */}
      <span
        className="sr-only select-none"
        onFocus={(e) => showFocus(e, true)}
        onBlur={(e) => showFocus(e, false)}
      >
        {text}
      </span>
      <span aria-hidden="true">{body}</span>
      <TypeSplitContext.Provider value={ctx}>
        {reducedMotion ? null : children}
      </TypeSplitContext.Provider>
    </Tag>
  );
}

/* Hooks */

/** True once mounted; when `wait`, also once document.fonts.ready resolves. */
function useFontsReady(wait: boolean) {
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const fonts = typeof document !== "undefined" ? document.fonts : null;
    if (!wait || !fonts) {
      // Committed before paint: the from-state lands in the first frame.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReady(true);
      return;
    }
    let alive = true;
    fonts.ready.then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [wait]);
  return ready;
}

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () =>
      typeof window.matchMedia === "function" &&
      window.matchMedia(REDUCED).matches,
    () => false,
  );
}

/**
 * Each word's line as --i, measured by offsetTop (which a running translate does not move) and again once fonts settle.
 * Written straight onto the spans so the running CSS animations carry on and only their delays change.
 */
function useLineRungs(
  root: React.RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!enabled || !el) return;
    let alive = true;
    const measure = () => {
      if (!alive) return;
      let top: number | null = null;
      let line = -1;
      el.querySelectorAll<HTMLElement>('[data-unit="word"]').forEach((w) => {
        if (w.offsetTop !== top) {
          top = w.offsetTop;
          line++;
        }
        w.style.setProperty("--i", String(line));
      });
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => {
      alive = false;
    };
  }, [enabled, root]);
}

/**
 * Lines as word counts per line, from the word spans' offsetTop; null while unknown (server, before fonts, re-measure).
 * A width change resets to null so words render flat again and the layout effect re-measures before paint.
 */
function useLines(root: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [lines, setLines] = useState<number[] | null>(null);
  const [generation, setGeneration] = useState(0);
  const width = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!enabled || lines !== null || !root.current) return;
    const units =
      root.current.querySelectorAll<HTMLElement>('[data-unit="word"]');
    const counts: number[] = [];
    let lastTop: number | null = null;
    units.forEach((el) => {
      if (el.offsetTop !== lastTop) {
        counts.push(0);
        lastTop = el.offsetTop;
      }
      counts[counts.length - 1]++;
    });
    // Measure-then-render: lines exist only after layout, and must be
    // committed before paint so effects start on the final DOM.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLines(counts);
    setGeneration((g) => g + 1);
  }, [enabled, lines, root]);

  useLayoutEffect(() => {
    if (!enabled || !root.current || typeof ResizeObserver === "undefined") {
      return;
    }
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      if (width.current !== null && width.current !== w) setLines(null);
      width.current = w;
    });
    ro.observe(root.current);
    return () => ro.disconnect();
  }, [enabled, root]);

  return { lines, generation };
}
