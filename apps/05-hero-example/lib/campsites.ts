/**
 * The two campsites: the one list every surface that names them reads (content/README.md §2).
 * Blurbs are the client's first two sentences only, a copy cut the client confirms; the name inconsistencies are the client's, kept.
 */

import type { CampsiteSlug } from "@/lib/campsite-routes";

export type Campsite = {
  /** Stable key. Also the client's own URL slug for the campsite's page. */
  id: "stenroset" | "city";
  name: string;
  blurb: string;
  cta: {
    label: string;
    href: string;
  };
  /**
   * Verbatim from gemensamt.md §"Kontaktuppgifter". `phone.tel` is E.164 because a hyphen in a `tel:` href breaks some handsets.
   */
  contact: {
    /** Street line and postcode line, split so a footer can stack them and an
     *  address table can put them on one row. */
    address: { street: string; postal: string };
    phone: { display: string; tel: string };
    email: string;
  };
  /**
   * The Campcation link, distinct from `cta`, which points at the campsite's own page.
   * `shortLabel` still names the campsite; call sites prefix a screen-reader-only "Boka" (ShortBookingLabel, src/components/ui/navigation/boka-actions.tsx).
   */
  booking: { label: string; shortLabel: string; href: string };
  /** Reception hours, per surface — see `Reception`. */
  reception: Reception;
};

/** One row of an hours schedule: the period ("Fredag", "Varje dag") and its
 *  opening hours. */
export type HoursRow = { period: string; hours: string };

/** One surface's rendering of the reception hours: the schedule's rows (empty
 *  = no table) and the plain lines under it, verbatim. */
export type ReceptionHours = {
  rows: readonly HoursRow[];
  notes: readonly string[];
};

/**
 * Reception hours per surface; the two sources genuinely differ, so they stay apart.
 *   - `prices`: the price pages' "Öppettider reception"; CITY's source is a sentence, so no rows.
 *   - `contact`: /kontakt's CampsiteContact.
 *   - `callLead`: the words before the dialable number, same on both surfaces.
 */
export type Reception = {
  prices: ReceptionHours;
  contact: ReceptionHours;
  callLead: string;
};

/** Stenröset's schedule, priser-stenroset.md lines 161–170. */
const STENROSET_HOURS: readonly HoursRow[] = [
  { period: "Måndag–Torsdag", hours: "9.00–12.00" },
  { period: "Fredag", hours: "9.00–19.00" },
  { period: "Lördag", hours: "9.00–18.00" },
  { period: "Söndag", hours: "9.00–12.30" },
];

/**
 * Where the cards point. Paths are written out, typed against CampsiteSlug, not built with campsitePath():
 * campsite-routes.ts imports this module, so calling into it here would hit its slug table in the temporal dead zone.
 * Never one shared href: a generic Boka is a bug (brief §2).
 */
const CTA_LABEL = "Läs mer och BOKA";

const OVERVIEW_PATH: Record<Campsite["id"], `/${CampsiteSlug}`> = {
  stenroset: "/stenroset",
  city: "/camping-city",
};

export const CAMPSITES: Campsite[] = [
  {
    id: "stenroset",
    name: "Stenrösets Camping",
    blurb:
      "På Stenrösets camping trivs barnfamiljen. Här finns pool, minigolf, natur i mängder, servering, kiosk, trampbilar och massa andra roliga aktiviteter.",
    cta: { label: CTA_LABEL, href: OVERVIEW_PATH.stenroset },
    contact: {
      address: { street: "Assarebo Stenröset 2", postal: "461 98 Trollhättan" },
      phone: { display: "+46520-70710", tel: "+4652070710" },
      email: "info@stenrosetscamping.se",
    },
    booking: {
      label: "Boka Stenrösets Camping",
      shortLabel: "Stenrösets",
      href: "https://www.campcation.com/sv/campsite/stenrosets-camping-trollhattan",
    },
    reception: {
      prices: {
        rows: STENROSET_HOURS,
        notes: ["Självincheckning eller förbokning gäller resterande tider"],
      },
      contact: {
        rows: STENROSET_HOURS,
        notes: [
          "Självincheckning eller förbokning gäller resterande tider.",
          "När receptionen är stängd finns ett journummer utanför receptionen.",
        ],
      },
      callLead: "Ring vid frågor eller bokning",
    },
  },
  {
    id: "city",
    name: "Trollhättans Camping CITY",
    blurb:
      "Gillar du småstadspuls och restaurangbesök? Då är Trollhättan City Camping något för dig.",
    cta: { label: CTA_LABEL, href: OVERVIEW_PATH.city },
    contact: {
      address: { street: "Kungsportsvägen 7", postal: "461 39 Trollhättan" },
      phone: { display: "+46790779516", tel: "+46790779516" },
      email: "city@stenrosetscamping.se",
    },
    booking: {
      label: "Boka Trollhättans Camping CITY",
      shortLabel: "Trollhättans CITY",
      href: "https://www.campcation.com/sv/campsite/trollhattans-camping-city",
    },
    reception: {
      prices: {
        rows: [],
        notes: ["Öppet 9.00–18.00 varje dag", "Självincheckning eller förbokning gäller"],
      },
      contact: {
        rows: [{ period: "Varje dag", hours: "9.00–18.00" }],
        notes: [
          "Självincheckning eller förbokning gäller.",
          "Obs! Hela anläggningen är kontantfri.",
        ],
      },
      callLead: "Ring vid frågor",
    },
  },
];

/**
 * One campsite by id. A guard clause rather than `CAMPSITES[0]` or a `!` on find, so a third campsite cannot yield a silent wrong answer.
 */
export function getCampsite(id: Campsite["id"]): Campsite {
  const found = CAMPSITES.find((campsite) => campsite.id === id);
  if (!found) throw new Error(`Unknown campsite id: ${id}`);
  return found;
}
