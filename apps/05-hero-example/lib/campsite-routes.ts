/**
 * The campsite URL segment. Both campsites render from one route tree, src/app/(interior)/[campsite]/.
 * Slugs do not equal campsite ids ("camping-city" vs "city"); the mapping lives here once.
 * Stenröset-only pages export STENROSET_PARAMS, so e.g. /camping-city/restaurang 404s with dynamicParams = false.
 */

import { type Campsite, getCampsite } from "@/lib/campsites";

export type CampsiteSlug = "stenroset" | "camping-city";

const SLUG_TO_ID: Record<CampsiteSlug, Campsite["id"]> = {
  stenroset: "stenroset",
  "camping-city": "city",
};

export const CAMPSITE_SLUGS = Object.keys(SLUG_TO_ID) as CampsiteSlug[];

export function isCampsiteSlug(slug: string): slug is CampsiteSlug {
  return slug in SLUG_TO_ID;
}

/** The campsite a slug names, or `null` for a slug that is not one. */
export function campsiteFromSlug(slug: string): Campsite | null {
  if (!isCampsiteSlug(slug)) return null;
  return getCampsite(SLUG_TO_ID[slug]);
}

/** The slug a campsite's pages live under. */
export function slugForCampsite(id: Campsite["id"]): CampsiteSlug {
  const slug = CAMPSITE_SLUGS.find((s) => SLUG_TO_ID[s] === id);
  if (!slug) throw new Error(`No slug for campsite id: ${id}`);
  return slug;
}

/** `/stenroset` or `/camping-city`, with an optional sub-path appended. */
export function campsitePath(id: Campsite["id"], sub = ""): string {
  return `/${slugForCampsite(id)}${sub}`;
}

/** Params for the pages both campsites have. */
export const CAMPSITE_PARAMS = CAMPSITE_SLUGS.map((campsite) => ({ campsite }));

/** Params for the pages only Stenröset has (restaurant, activities, form). */
export const STENROSET_PARAMS = [{ campsite: "stenroset" as const }];
