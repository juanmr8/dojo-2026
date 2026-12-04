import Image from "next/image";
import { type CSSProperties } from "react";

import { HeroIntroLock } from "@/components/sections/home/hero-intro-lock";
import { HERO_PLACEHOLDER } from "@/components/sections/home/hero-placeholder";
import { BlurTitle } from "@/components/animations/blur-title";
import { STENROSETS } from "@/components/animations/blur-title-options";
import { RiseIn } from "@/components/animations/rise-in";
import { CampsiteCard, type CampsiteCardContent } from "@/components/sections/home/campsite-card";
import { LoopingVideo } from "@/components/ui/media/looping-video";
import { GapMarker } from "@/components/ui/price/gap-marker";
import { colSpan } from "@/lib/grid";

/**
 * Homepage hero: the film and the two campsite cards; the page's job is the campsite choice.
 * One screen less --header-h, and the media box is the only part that gives, floored by --hero-media-min (src/styles/tokens/layout.css).
 * The standfirst is the client's first sentence only, desktop only; the client still has to confirm the dropped sentences.
 * The intro is CSS only, lg only, once per session (src/styles/choreography/hero-intro.css, lib/hero-intro.ts).
 * Words and cards are props (the home_hero slice); the film, its poster and the inline placeholder stay here, because the placeholder is cut from the film.
 */

const HEADING_TYPE =
  "font-display text-[length:var(--text-display)] leading-[var(--leading-display)] font-medium tracking-[var(--tracking-display)]";

/* When each piece starts, in s after the title's first word; at lg that is --intro-text-start, before the intro's block has landed
   (--load-offset, src/styles/choreography/hero-intro.css). Tuned on the timeline, no longer the even heroSequence() step (load-rise.ts). */
const HERO_PLAY = {
  lead: 0.45,
  cards: {
    stenroset: { name: 0.5, blurb: 0.7, cta: 0.9 },
    city: { name: 1, blurb: 0.8, cta: 1.1 },
  },
} as const;

export type HeroProps = {
  /** The h1; null is an empty field (GapMarker). */
  heading: string | null;
  /** The standfirst beside it, desktop only. */
  lead: string | null;
  /** One card per campsite, Stenröset first. */
  cards: CampsiteCardContent[];
};

export function Hero({ heading, lead: standfirst, cards: content }: HeroProps) {
  return (
    // One screen less the header row, which the root layout renders above this section.
    <section data-header-overlay className="flex min-h-[calc(100svh-var(--header-h))] flex-col">
      <HeroIntroLock />
      {/* `@container` lets the frame measure its 16:9 height in cqw. The frame clips, not this box: in step two it is taller than the box.
          flex-1 with a floor: this box is the section's slack. */}
      <div className="@container relative mx-[var(--grid-margin)] min-h-[var(--hero-media-min)] flex-1">
        {/* The frame: at rest exactly the box; only the intro gives it a height of its own, held under the block as it slides up. */}
        <div className="hero-intro-frame absolute inset-0 overflow-clip">
          {/* The picture as one thing the intro scales and shifts; the walls, outside it, stay still. */}
          <div className="hero-intro-media absolute inset-0">
            {/* Inline placeholder under everything (hero-placeholder.ts); unoptimized because a data URI has nothing to optimise. */}
            <Image
              src={HERO_PLACEHOLDER}
              alt=""
              aria-hidden
              fill
              unoptimized
              loading="eager"
              sizes="100vw"
              className="object-cover object-top"
            />
            {/* LoopingVideo stops at frame 0 for reduced motion, and the poster is that frame, so the swap is invisible.
                preload="auto" because this is the first screen; object-top keeps the crop still while the frame's bottom edge rises in the intro. */}
            <LoopingVideo
              src="/videos/hero.mp4"
              alternates={[
                { src: "/videos/hero.webm", type: "video/webm; codecs=av01.0.05M.08" },
              ]}
              poster="/videos/hero-poster.jpg"
              preload="auto"
              loading="eager"
              label="Stenrösets Camping en sommardag: campingen från luften, en husbil som rullar in mellan husvagnarna, en tallrik från restaurangen och poolen mellan gräsplatserna."
              className="absolute inset-0 size-full object-cover object-top"
            />
            {/* Tonal scrim, heavier than the artboard's because it sits over an encode: --hero-film-scrim in src/styles/tokens/color.css. */}
            <div aria-hidden className="absolute inset-0 bg-[var(--hero-film-scrim)]" />
          </div>

          {/* The four walls; --wall-x/--wall-y tell the keyframes in src/styles/choreography/hero-intro.css which way is out.
              lg only: below lg there is no intro, and a wall that never moves is a white block on the photograph. */}
          <div aria-hidden className="hero-intro-wall pointer-events-none absolute inset-x-0 top-0 hidden h-[var(--intro-window-y)] bg-surface [--wall-x:0] [--wall-y:-1] lg:block" />
          <div aria-hidden className="hero-intro-wall pointer-events-none absolute inset-x-0 bottom-0 hidden h-[var(--intro-window-y)] bg-surface [--wall-x:0] [--wall-y:1] lg:block" />
          <div aria-hidden className="hero-intro-wall pointer-events-none absolute inset-y-0 left-0 hidden w-[var(--intro-window-x)] bg-surface [--wall-x:-1] [--wall-y:0] lg:block" />
          <div aria-hidden className="hero-intro-wall pointer-events-none absolute inset-y-0 right-0 hidden w-[var(--intro-window-x)] bg-surface [--wall-x:1] [--wall-y:0] lg:block" />
        </div>
      </div>

      {/* Full-bleed with the columns carrying the page margin, because colSpan() resolves against the containing block (lib/grid.ts).
          bg-surface because in the intro this block slides up over the picture and is what covers it (src/styles/choreography/hero-intro.css).
          The rule under the photograph is this block's ::before, so it sits on the picture's edge; hero-rule fades in on the slide's clock, full as the block lands. */}
      <div className="hero-intro-content relative flex shrink-0 flex-col bg-surface before:absolute before:inset-x-[var(--grid-margin)] before:bottom-full before:h-px before:bg-border lg:flex-row lg:gap-[var(--grid-gutter)]">
        {/* justify-end lands the heading level with the foot of the cards; the --space-xl bottom padding matches the card's, so the text lines up, not the boxes. */}
        <div
          style={{ "--hero-heading-col": colSpan(5) } as CSSProperties}
          className="mx-[var(--grid-margin)] flex flex-col justify-end pt-[var(--space-lg)] lg:mr-0 lg:w-[var(--hero-heading-col)] lg:shrink-0 lg:pt-0 lg:pb-[var(--space-xl)]"
        >
          {heading ? (
            <BlurTitle
              as="h1"
              text={heading}
              className={HEADING_TYPE}
              options={STENROSETS.hero}
            />
          ) : (
            <h1 className={HEADING_TYPE}>
              <GapMarker />
            </h1>
          )}
        </div>

        {/* Seven columns, ruled off down the left edge for its whole height. */}
        <div
          style={{ "--hero-text-col": colSpan(7) } as CSSProperties}
          className="hero-rule mx-[var(--grid-margin)] mt-[var(--space-2xl)] flex flex-col lg:mx-0 lg:mt-0 lg:w-[var(--hero-text-col)] lg:shrink-0 lg:border-l lg:border-border"
        >
          {/* Measure and gap are --hero-lead-measure and --hero-lead-gap in src/styles/tokens/layout.css.
              box-content so the ch measure is not reduced by the lg padding. */}
          <RiseIn
            delay={HERO_PLAY.lead}
            className="mb-[var(--hero-lead-gap)] box-content hidden max-w-[var(--hero-lead-measure)] font-display text-[length:var(--text-lead)] leading-[var(--leading-lead)] font-medium tracking-[var(--tracking-display)] lg:block lg:pt-[var(--space-lg)] lg:pl-[var(--space-lg)]"
          >
            {standfirst ?? <GapMarker />}
          </RiseIn>

          {/* mt-auto keeps the cards at the hero's foot. divide-y to md:divide-x is the one rule between the cards, across when stacked and down side by side. */}
          <div className="hero-rule mt-auto grid border-t border-border divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* A one-cell grid so the card stretches to the row's height; the rule between the cards lands on this wrapper. */}
            {content.map((card) => (
              <div key={card.id} className="hero-rule grid md:odd:pr-[var(--space-lg)] md:even:pl-[var(--space-lg)] lg:odd:pr-0 lg:even:pl-0">
                <CampsiteCard card={card} play={HERO_PLAY.cards[card.id]} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
