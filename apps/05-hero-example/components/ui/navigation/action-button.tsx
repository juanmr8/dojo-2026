/**
 * The chip that carries a page's primary action; the label is a prop.
 * 38px tall (10px padding, 16px icon), see --space-control in src/styles/rhythm.css.
 * Two builds chosen by breakpoint, both in markup, CSS picks one. Mobile is one chip and may wrap
 * (max-w-full; nowrap overflowed the page below ~358px). Desktop (lg) is the swap, icon rendered twice,
 * nowrap so the sliding label never reflows; choreography in src/styles/choreography/action-button.css.
 * `inverted` is for light surfaces: colours swap and the single-colour arrow inverts via filter.
 */

import type { CSSProperties } from "react";

import { InViewCue } from "@/components/ui/motion/in-view-cue";

/**
 * A link by default; `type: "submit"` makes the same chip a form's submit <button>.
 * `.action-button` styles by class, not tag; the hidden build's display: none keeps it out of tab order and AT.
 */
type ActionTarget = { href: string; type?: never } | { type: "submit"; href?: never };

type ActionButtonProps = ActionTarget & {
  children: React.ReactNode;
  /** The phone's shorter label, where the desktop one is a sentence; absent means the label is used as is. */
  shortLabel?: React.ReactNode;
  /** Rendered at 16px; at both ends of the swap on desktop. Defaults to the arrow. */
  icon?: React.ReactNode;
  /** Dark chips, light label — the chip standing on a light surface. */
  inverted?: boolean;
  /**
   * In-view cue: the hover swap played backwards on first view (in-view-cue.tsx). `false` where something
   * else already drives the cue, since a nested flag would fight it. `{ load: s }` stamps the flag in the
   * server HTML and plays from first paint at `s` seconds, for a hero chip (load-rise.ts).
   */
  cue?: boolean | { load: number };
  className?: string;
};

/* Exported asset, not redrawn. */
const ARROW = (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/icons/arrow-right.svg" alt="" className="block size-full" />
);

/** Colour, focus ring and type — everything both builds share. */
function linkClasses(inverted: boolean, className?: string) {
  return `items-center justify-center leading-[var(--leading-nav)] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 ${
    inverted
      ? "text-text-light focus-visible:outline-surface-dark [&_img]:invert"
      : "text-text-dark focus-visible:outline-surface-control"
  } ${className ?? ""}`;
}

/** The chip material. Decided once so every surface reads as the same one. */
function chipClasses(inverted: boolean) {
  return `rounded-md transition-colors duration-300 ${
    inverted ? "bg-surface-dark" : "bg-surface-control"
  }`;
}

/** The element under both builds: <a href> or <button type="submit">. */
function Control({
  href,
  className,
  children,
}: {
  href?: string;
  className: string;
  children: React.ReactNode;
}) {
  if (href === undefined) {
    return (
      <button type="submit" data-action-button="" className={`cursor-pointer ${className}`}>
        {children}
      </button>
    );
  }
  return (
    <a data-action-button="" href={href} className={className}>
      {children}
    </a>
  );
}

export function ActionButton({
  href,
  children,
  shortLabel,
  icon = ARROW,
  inverted = false,
  cue = true,
  className,
}: ActionButtonProps) {
  const link = linkClasses(inverted, className);
  const chip = chipClasses(inverted);

  /* Desktop: the swap. Cued, the lg switch moves onto the InViewCue wrapper: the flag must sit above
     .action-button for the cue selectors (src/styles/choreography/action-button.css) to match. */
  const desktop = (
    <Control
      href={href}
      className={`action-button relative ${cue ? "inline-flex" : "hidden lg:inline-flex"} ${link}`}
    >
      {/* Leading copy: scaled to nothing until the swap brings it in. */}
      <span className={`action-button__icon-wrap flex items-center justify-center py-[var(--space-control)] ${chip}`}>
        <span className="action-button__icon block size-[16px] shrink-0">
          {icon}
        </span>
      </span>

      <span className={`action-button__text-wrap flex items-center px-[var(--space-lg)] py-[var(--space-control)] whitespace-nowrap ${chip}`}>
        {children}
      </span>

      {/* Duplicate: the one actually on screen at rest, parked at the right. */}
      <span
        aria-hidden="true"
        className={`action-button__icon-wrap is--duplicate flex items-center justify-center py-[var(--space-control)] ${chip}`}
      >
        <span className="action-button__icon block size-[16px] shrink-0">
          {icon}
        </span>
      </span>
    </Control>
  );

  return (
    <>
      {/* Mobile: one chip, label and arrow together, nothing moving. */}
      <Control
        href={href}
        className={`inline-flex max-w-full gap-[var(--space-xs)] px-[var(--space-lg)] py-[var(--space-control)] lg:hidden ${chip} ${link}`}
      >
        {shortLabel ?? children}
        <span className="block size-[16px] shrink-0">{icon}</span>
      </Control>

      {typeof cue === "object" ? (
        <span
          data-button-cue=""
          style={{ "--button-cue-delay": `${cue.load}s` } as CSSProperties}
          className="hidden lg:inline-flex"
        >
          {desktop}
        </span>
      ) : cue ? (
        <InViewCue as="span" className="hidden lg:inline-flex">
          {desktop}
        </InViewCue>
      ) : (
        desktop
      )}
    </>
  );
}
