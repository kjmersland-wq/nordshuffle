// Redigerte bandprofiler (band_profiles) og hvordan de blir til et Band på den offentlige siden.
// Det offentlige leser BARE fra band_profiles (published = 1). Råteksten i submissions brukes aldri her.
import type { Band, GenreKey, Localized, Venue } from "@/data/bands";
import type { Db } from "./db";

export interface Submission {
  id: number;
  band_name: string;
  region: string;
  description: string;
  members: string;
  feedback: string;
  video1: string;
  video2: string;
  songs: string;
  releases: string;
  photo_link: string;
  photographer: string;
  people: string;
  compact: string;
  tech: string;
  contact_person: string;
  email: string;
  phone: string;
  message: string;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
  image_id?: number | null;
  published?: number | null;
}

export interface Profile {
  id: number;
  submission_id: number;
  slug: string;
  name: string;
  hometown: string;
  genres: string; // JSON GenreKey[]
  venues: string; // JSON Venue[]
  members_count: number;
  member_roles: string; // JSON Localized
  short_bio: string;
  long_bio: string;
  quotes: string; // JSON {text: Localized, source}[]
  videos: string; // JSON {youtubeId, title: Localized, kind}[]
  image_id: number | null;
  photo_url: string;
  photo_credit: string;
  compact_setup: string;
  stage_needs: string;
  set_length: string;
  tech_rider_url: string;
  contact_email: string;
  website: string;
  approved: number;
  published: number;
  published_at: string;
  updated_at: string;
}

export const SUBMISSION_STATUS: Record<string, string> = {
  ny: "Ny",
  under_arbeid: "Under arbeid",
  publisert: "Publisert",
  avvist: "Ikke aktuelt nå",
};

export const GENRE_KEYS: GenreKey[] = ["blues", "bluesrock", "americana", "roots", "jazz"];
export const VENUE_KEYS: Venue[] = ["club", "festival"];

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  try {
    const v = JSON.parse(s ?? "") as unknown;
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/** Localized fra JSON; tomme språk fjernes, og en faller tilbake til første språk som finnes. */
function localized(s: string): Localized | undefined {
  const raw = parseJson<Record<string, unknown>>(s, {});
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw))
    if (typeof v === "string" && v.trim()) out[k] = v.trim();
  if (!out["en"]) {
    const first = Object.values(out)[0];
    if (!first) return undefined;
    out["en"] = first;
  }
  return out as Localized;
}

const L = (s: string): Localized => localized(s) ?? { en: "" };

const safeUrl = (u: string): string => (/^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : "");

/** Gjør en publisert profil om til samme form som bandene i src/data/bands.ts. */
export function profileToBand(p: Profile): Band {
  const genres = parseJson<string[]>(p.genres, []).filter((g): g is GenreKey =>
    (GENRE_KEYS as string[]).includes(g),
  );
  const venues = parseJson<string[]>(p.venues, []).filter((v): v is Venue =>
    (VENUE_KEYS as string[]).includes(v),
  );
  const videos = parseJson<{ youtubeId?: string; title?: Record<string, string>; kind?: string }[]>(
    p.videos,
    [],
  )
    .filter((v) => typeof v.youtubeId === "string" && /^[\w-]{6,20}$/.test(v.youtubeId))
    .map((v) => ({
      youtubeId: v.youtubeId as string,
      kind: v.kind === "studio" ? ("studio" as const) : ("live" as const),
      title: localized(JSON.stringify(v.title ?? {})) ?? { en: p.name },
    }));
  const quotes = parseJson<{ text?: Record<string, string>; source?: string }[]>(p.quotes, [])
    .map((q) => ({
      text: localized(JSON.stringify(q.text ?? {})),
      source: String(q.source ?? "").trim(),
    }))
    .filter((q): q is { text: Localized; source: string } => Boolean(q.text));
  const src = p.image_id ? `/media/band/${p.image_id}` : safeUrl(p.photo_url);
  const compact = localized(p.compact_setup);
  const website = safeUrl(p.website);
  return {
    slug: p.slug,
    name: p.name,
    hometown: p.hometown,
    genres: genres.length ? genres : ["blues"],
    venues: venues.length ? venues : ["club"],
    ...(compact ? { compactSetup: compact } : {}),
    members: { count: p.members_count, roles: L(p.member_roles) },
    shortBio: L(p.short_bio),
    longBio: L(p.long_bio),
    photos: src
      ? [
          {
            id: "p1",
            orientation: "landscape",
            live: true,
            caption: { en: p.name },
            credit: p.photo_credit,
            src,
          },
        ]
      : [],
    videos,
    setLength: L(p.set_length),
    stageNeeds: L(p.stage_needs),
    techRiderUrl: safeUrl(p.tech_rider_url),
    epk: {},
    quotes,
    festivals: [],
    awards: [],
    availability: [],
    contactEmail: p.contact_email,
    ...(website ? { website } : {}),
  };
}

/** Kolonnene som er trygge å vise offentlig (ingen kobling til råteksten). */
const PUBLIC_COLS =
  "id, submission_id, slug, name, hometown, genres, venues, members_count, member_roles, short_bio, long_bio, " +
  "quotes, videos, image_id, photo_url, photo_credit, compact_setup, stage_needs, set_length, tech_rider_url, " +
  "contact_email, website, approved, published, published_at, updated_at";

export async function publishedBands(db: Db): Promise<Band[]> {
  const rows = await db.all<Profile>(
    `SELECT ${PUBLIC_COLS} FROM band_profiles WHERE published = 1 ORDER BY published_at DESC, id DESC`,
  );
  return rows.map(profileToBand);
}

/** Hva som mangler før en profil kan publiseres. Tom liste = klar. */
export function missingForPublish(p: Profile): string[] {
  const out: string[] = [];
  const has = (s: string) => Boolean(parseJson<Record<string, string>>(s, {})["en"]?.trim());
  if (!p.name.trim()) out.push("bandnavn");
  if (!p.slug.trim()) out.push("adresse (slug)");
  if (!has(p.short_bio)) out.push("kort tekst på engelsk");
  if (!has(p.long_bio)) out.push("lang tekst på engelsk");
  if (!parseJson<unknown[]>(p.videos, []).length) out.push("minst én video");
  if (!p.contact_email.trim()) out.push("kontakt-e-post");
  if (!p.approved) out.push("at bandet har godkjent teksten");
  return out;
}
