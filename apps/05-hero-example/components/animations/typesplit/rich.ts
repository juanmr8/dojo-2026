/* rich: TypeSplit's text when it is more than a string; every word remembers its inline elements (`wraps`) so each line rebuilds them.
   Walked with Children.toArray, never by hand: lazy Flight references from a server component would cause a hydration mismatch. */

import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { DASH_BREAK, type Word } from "@/components/animations/typesplit/tokenize";

export type Wrap = {
  el: ReactElement;
  /** The link's place among the text's links in source order, -1 for a non-link; pairs a visible
      fragment with the real link in the screen-reader copy. */
  link: number;
};

const INLINE = new Set([
  "a",
  "abbr",
  "b",
  "code",
  "em",
  "i",
  "mark",
  "s",
  "small",
  "span",
  "strong",
  "u",
]);

type Props = { children?: ReactNode; href?: unknown };

function isLink(el: ReactElement) {
  return (el.props as Props).href !== undefined;
}

/** True when `node` is only text and text-bearing inline elements. */
export function isRichText(node: ReactNode): boolean {
  if (node == null || typeof node === "boolean") return true;
  if (typeof node === "string" || typeof node === "number") return true;
  const nodes = Children.toArray(node);
  if (nodes.length !== 1) return nodes.every(isRichText);
  const el = nodes[0];
  if (!isValidElement(el)) return false;
  const { children } = el.props as Props;
  if (el.type === Fragment) return isRichText(children);
  const inline =
    (typeof el.type === "string" && INLINE.has(el.type)) || isLink(el);
  // A childless element (an icon, a dot, a <br>) carries no text.
  return inline && children != null && isRichText(children);
}

/** Words of rich text, each with the inline elements it sits in. */
export function richWords(node: ReactNode): Word[] {
  const out: Word[] = [];
  let links = 0;

  const walk = (n: ReactNode, wraps: readonly Wrap[]) => {
    if (n == null || typeof n === "boolean") return;
    if (typeof n === "string" || typeof n === "number") {
      for (const [part] of String(n).matchAll(/\s+|\S+/g)) {
        if (/^\s/.test(part)) {
          // Whitespace at a run's edge still separates words across runs.
          if (out.length) out[out.length - 1].spaceAfter = true;
          continue;
        }
        for (const text of part.split(DASH_BREAK).filter(Boolean)) {
          out.push({ text, spaceAfter: false, wraps });
        }
      }
      return;
    }
    const nodes = Children.toArray(n);
    if (nodes.length !== 1) {
      nodes.forEach((c) => walk(c, wraps));
      return;
    }
    const el = nodes[0];
    if (typeof el === "string" || typeof el === "number") {
      walk(el, wraps);
      return;
    }
    if (!isValidElement(el)) return;
    const { children } = el.props as Props;
    if (el.type === Fragment) {
      walk(children, wraps);
      return;
    }
    walk(children, [...wraps, { el, link: isLink(el) ? links++ : -1 }]);
  };

  walk(node, []);
  if (out.length) out[out.length - 1].spaceAfter = false;
  return out;
}
