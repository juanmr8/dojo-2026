import { ActionButton } from "@/components/ui/navigation/action-button";
import { RiseIn } from "@/components/animations/rise-in";
import { GapMarker } from "@/components/ui/price/gap-marker";
import type { Campsite } from "@/lib/campsites";

/**
 * One campsite as a card: name, blurb, button, no photograph. If it ever gains one, CITY needs a labelled placeholder, never a Stenröset frame.
 * Borders belong to the row it sits in (hero.tsx), not the card; `h2` is fixed until a second caller needs another level.
 */

/** The name and the button's href are the campsite's own (settings); blurb and button label are the slice's. Null is an empty field. */
export type CampsiteCardContent = {
  id: Campsite["id"];
  name: string;
  blurb: string | null;
  cta: { label: string | null; href: string };
};

export function CampsiteCard({
  card,
  play,
}: {
  card: CampsiteCardContent;
  /** In a hero: when the name, the blurb and the button play on load, in s. */
  play?: { name: number; blurb: number; cta: number };
}) {
  const blurb = card.blurb ?? <GapMarker />;

  return (
    <article className="flex flex-col pt-[var(--space-lg)] pb-[var(--space-xl)] lg:px-[var(--space-lg)]">
      {play ? (
        <RiseIn as="h2" delay={play.name} className="font-bold">
          {card.name}
        </RiseIn>
      ) : (
        <h2 className="font-bold">{card.name}</h2>
      )}

      {play ? (
        <RiseIn delay={play.blurb} className="mt-[var(--space-xs)] text-text-secondary">
          {blurb}
        </RiseIn>
      ) : (
        <p className="mt-[var(--space-xs)] text-text-secondary">{blurb}</p>
      )}

      {/* mt-auto, so the two buttons share a line however unevenly the blurbs wrap. An empty label drops the button. */}
      {card.cta.label && (
        <div className="mt-auto pt-[var(--space-md)]">
          <ActionButton inverted href={card.cta.href} cue={play ? { load: play.cta } : true}>
            {card.cta.label}
          </ActionButton>
        </div>
      )}
    </article>
  );
}
