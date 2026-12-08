/**
 * NORDSHUFFLE BAND DATA — the single source for every band on the site.
 * To add a band: copy the object below, give it a unique `slug`, and fill in the fields.
 * Text fields are per language (`Localized`); only `en` is required, other languages fall back to English.
 * Everything marked PLACEHOLDER must be replaced with real data before launch.
 */
import type { Lang } from "@/i18n/config";

export type Localized = { en: string } & Partial<Record<Exclude<Lang, "en">, string>>;
// Focus: blues, blues rock, Americana and roots, with room for blues-jazz where it fits.
export type GenreKey = "blues" | "bluesrock" | "americana" | "roots" | "delta" | "bluesjazz";
export type Venue = "club" | "festival";
export type Region = "PL" | "BALTICS" | "DACH";

export type Photo = {
  id: string;
  orientation: "landscape" | "portrait";
  live?: boolean;
  caption: Localized;
  credit: string; // photographer
  src?: string; // real image URL; leave out to show a placeholder
};

export type Video = { youtubeId: string; title: Localized; kind: "live" | "studio"; placeholder?: boolean };

export type AvailabilityWindow = { from: number; to: number; regions: Region[] }; // months 1–12, 2027

export type Band = {
  slug: string;
  name: string;
  placeholder?: boolean;
  featured?: boolean;
  hometown: string;
  genres: GenreKey[];
  venues: Venue[]; // "club" = club-ready, "festival" = festival-ready
  compactSetup?: Localized; // compact club set-up, leave out if none
  members: { count: number; roles: Localized };
  shortBio: Localized;
  longBio: Localized;
  photos: Photo[];
  videos: Video[];
  setLength: Localized;
  stageNeeds: Localized;
  techRiderUrl: string;
  epk: Partial<Record<Lang, string>>;
  quotes: { text: Localized; source: string }[];
  festivals: string[];
  awards: string[];
  availability: AvailabilityWindow[];
  contactEmail: string;
  website?: string;
};

export const bands: Band[] = [
  {
    slug: "band-name-placeholder",
    name: "Band Name (placeholder)",
    placeholder: true,
    featured: true,
    hometown: "Kristiansand, Norway",
    genres: ["blues", "bluesrock", "roots"],
    venues: ["club", "festival"],
    compactSetup: { en: "Yes – stripped-down club set-up on a 3 × 3 m stage, small backline, quick load-in (placeholder)" },
    members: { count: 4, roles: { en: "Vocals & guitar, lead guitar, bass, drums (placeholder)" } },
    shortBio: {
      en: "PLACEHOLDER — A four-piece blues band from Kristiansand on Norway's south coast, playing heavy shuffles, slow-burning Chicago grooves and raw roots with a cold northern edge.",
    },
    longBio: {
      en: "PLACEHOLDER — Formed in the harbour bars of Kristiansand, the band grew up on old 78s, Chicago records and long winter nights in the rehearsal room. Their sound sits between the Delta and the North Sea: shuffles that swing hard, slide guitar that cries, and a rhythm section that never lets the floor stand still.\n\nPLACEHOLDER — They have played clubs and festivals across Norway and are now looking for stages in Poland, the Baltics and the German-speaking countries. Live, they bring two sets of original songs and reworked classics, and they love a crowd that dances.\n\nPLACEHOLDER — Replace this text with the band's real biography.",
    },
    photos: [
      { id: "p1", orientation: "landscape", live: true, caption: { en: "Live on stage (placeholder)" }, credit: "Photographer Name (placeholder)" },
      { id: "p2", orientation: "portrait", caption: { en: "Band portrait (placeholder)" }, credit: "Photographer Name (placeholder)" },
      { id: "p3", orientation: "landscape", caption: { en: "Harbour, Kristiansand (placeholder)" }, credit: "Photographer Name (placeholder)" },
      { id: "p4", orientation: "portrait", caption: { en: "Guitar detail (placeholder)" }, credit: "Photographer Name (placeholder)" },
    ],
    videos: [
      { youtubeId: "PLACEHOLDER_LIVE_1", kind: "live", placeholder: true, title: { en: "Live at a club (placeholder)" } },
      { youtubeId: "PLACEHOLDER_LIVE_2", kind: "live", placeholder: true, title: { en: "Festival set (placeholder)" } },
      { youtubeId: "PLACEHOLDER_STUDIO_1", kind: "studio", placeholder: true, title: { en: "Studio track (placeholder)" } },
    ],
    setLength: { en: "2 × 45–60 min (or 1 × 90 min)" },
    stageNeeds: { en: "Club-sized: from 4 × 3 m, 3 vocal mics, 2 guitar amps, bass amp, compact drum kit (backline can be discussed). Easy load-in. Placeholder." },
    techRiderUrl: "/files/placeholder-tech-rider.pdf",
    epk: {
      en: "/files/placeholder-epk-en.pdf",
      pl: "/files/placeholder-epk-pl.pdf",
      et: "/files/placeholder-epk-et.pdf",
      lv: "/files/placeholder-epk-lv.pdf",
      lt: "/files/placeholder-epk-lt.pdf",
      de: "/files/placeholder-epk-de.pdf",
      no: "/files/placeholder-epk-no.pdf",
    },
    quotes: [
      { text: { en: "“A shuffle that could wake the fjords.” (placeholder quote)" }, source: "Newspaper Name (placeholder)" },
      { text: { en: "“Raw, honest and loud in all the right places.” (placeholder quote)" }, source: "Blues Magazine (placeholder)" },
    ],
    festivals: ["Festival Name A (placeholder)", "Blues Club B (placeholder)", "Roots Festival C (placeholder)"],
    awards: ["Award Name (placeholder)"],
    availability: [
      { from: 3, to: 4, regions: ["DACH"] },
      { from: 6, to: 8, regions: ["PL", "BALTICS", "DACH"] },
      { from: 10, to: 11, regions: ["PL", "BALTICS"] },
    ],
    contactEmail: "band@example.com",
    website: "https://example.com",
  },
];

export function getBand(slug: string): Band | undefined {
  return bands.find((b) => b.slug === slug);
}

export function loc(value: Localized, lang: Lang): string {
  return value[lang] ?? value.en;
}

/** True when the band shows English text in a non-English page (shows the "translation coming" note). */
export function isFallback(value: Localized, lang: Lang): boolean {
  return lang !== "en" && !value[lang];
}
