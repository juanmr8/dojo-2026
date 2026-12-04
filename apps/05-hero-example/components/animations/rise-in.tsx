/* RiseIn: one piece of hero text risen on load at `delay` s; rich text goes to MaskParagraph's load flavour, anything else rises whole.
   Server component, CSS from first paint: no hydration to wait for. */

import type { ReactNode } from "react";
import { riseVars } from "@/components/animations/load-rise";
import { MaskParagraph } from "@/components/animations/mask-paragraph";
import { STENROSETS } from "@/components/animations/mask-paragraph-options";
import { isRichText } from "@/components/animations/typesplit/rich";

export function RiseIn({
  as: Tag = "p",
  delay,
  className,
  children,
}: {
  as?: "p" | "div" | "span" | "li" | "h2" | "h3";
  delay: number;
  /** A `span` needs `inline-block` or `block` here: an inline box cannot move. */
  className?: string;
  children: ReactNode;
}) {
  if (isRichText(children)) {
    return (
      <MaskParagraph
        as={Tag}
        text={children}
        className={className}
        options={STENROSETS.load(delay)}
      />
    );
  }
  return (
    <Tag style={riseVars(delay)} className={`load-rise ${className ?? ""}`}>
      {children}
    </Tag>
  );
}
