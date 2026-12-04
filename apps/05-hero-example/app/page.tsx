import { Hero } from "@/components/sections/home/hero";
import { CAMPSITES } from "@/lib/campsites";

/* The words the home_hero slice carries in Prismic, hardcoded here; names and links are the campsites' own (lib/campsites.ts). */
const COPY = {
  heading: "Två campingar. En Trollhättan.",
  lead: "Välj mellan naturen vid Stenröset och pulsen i stan.",
};

export default function Page() {
  const cards = CAMPSITES.map(({ id, name, blurb, cta }) => ({ id, name, blurb, cta }));

  return (
    <main>
      <Hero heading={COPY.heading} lead={COPY.lead} cards={cards} />
      {/* Something below the fold, so the page scrolls and the intro's scroll lock is visible. */}
      <section className="mx-[var(--grid-margin)] min-h-svh py-[var(--section-y-lg)] text-text-secondary">
        Nästa sektion.
      </section>
    </main>
  );
}
