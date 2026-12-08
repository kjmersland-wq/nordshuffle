// Logikk for innsendinger i /admin: utgangspunkt for profilen, lesing av redigeringsskjemaet og
// teksten Kjell kan sende til bandet for godkjenning.
import { bands as staticBands } from "@/data/bands";
import { slugify, youTubeId, type Member } from "@/lib/band-submission";
import type { Db } from "./db";
import { LANGS } from "./mail-templates";
import { GENRE_KEYS, type Profile, type Submission, VENUE_KEYS, parseJson } from "./profiles";

export const PROFILE_LANGS = Object.keys(LANGS) as (keyof typeof LANGS)[];

export const members = (s: Submission): Member[] => parseJson<Member[]>(s.members, []);

/** Linjer «lenke | tittel | live/studio» (videoer) og «sitat | kilde» (sitater). */
const splitLine = (l: string): string[] => l.split("|").map((x) => x.trim());

export function videosToLines(json: string): string {
  return parseJson<{ youtubeId: string; title?: Record<string, string>; kind?: string }[]>(json, [])
    .map((v) =>
      [
        `https://youtu.be/${v.youtubeId}`,
        v.title?.["en"] ?? "",
        v.kind === "studio" ? "studio" : "live",
      ].join(" | "),
    )
    .join("\n");
}

export function linesToVideos(text: string): { json: string; bad: string[] } {
  const out: { youtubeId: string; title: { en: string }; kind: string }[] = [];
  const bad: string[] = [];
  for (const line of text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)) {
    const [url = "", title = "", kind = ""] = splitLine(line);
    const id = youTubeId(url);
    if (!id) bad.push(url);
    else
      out.push({
        youtubeId: id,
        title: { en: title },
        kind: kind.toLowerCase() === "studio" ? "studio" : "live",
      });
  }
  return { json: JSON.stringify(out), bad };
}

export function quotesToLines(json: string): string {
  return parseJson<{ text?: Record<string, string>; source?: string }[]>(json, [])
    .map((q) => `${q.text?.["en"] ?? ""} | ${q.source ?? ""}`)
    .join("\n");
}

function linesToQuotes(text: string): string {
  const out = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [t = "", source = ""] = splitLine(l);
      return { text: { en: t }, source };
    })
    .filter((q) => q.text.en);
  return JSON.stringify(out);
}

/** Utgangspunkt når Kjell åpner en innsending første gang: bare fakta, ingen av bandets tekster. */
export function defaultProfile(s: Submission, imageId: number | null): Profile {
  const ms = members(s);
  const videos = [s.video1, s.video2, ...s.songs.split(/\r?\n/)]
    .map((u, i) => ({ id: youTubeId(u.trim()), kind: i < 2 ? "live" : "studio" }))
    .filter((v) => v.id)
    .map((v) => ({ youtubeId: v.id, title: { en: "" }, kind: v.kind }));
  return {
    id: 0,
    submission_id: s.id,
    slug: slugify(s.band_name),
    name: s.band_name,
    hometown: s.region ? `${s.region}, Norway` : "Norway",
    genres: JSON.stringify(["blues"]),
    venues: JSON.stringify(["club"]),
    members_count: Number(s.people) || ms.length,
    member_roles: "{}",
    short_bio: "{}",
    long_bio: "{}",
    quotes: "[]",
    videos: JSON.stringify(videos),
    image_id: imageId,
    photo_url: imageId ? "" : s.photo_link,
    photo_credit: s.photographer,
    compact_setup: "{}",
    stage_needs: "{}",
    set_length: "{}",
    tech_rider_url: "",
    contact_email: s.email,
    website: "",
    approved: 0,
    published: 0,
    published_at: "",
    updated_at: "",
  };
}

type Form = { get(k: string): string; all(k: string): string[] };

function langJson(f: Form, field: string): string {
  const out: Record<string, string> = {};
  for (const l of PROFILE_LANGS) {
    const v = f.get(`${field}_${l}`).replace(/\r\n/g, "\n").trim();
    if (v) out[l] = v;
  }
  return JSON.stringify(out);
}

/** Leser redigeringsskjemaet. Returnerer profilen og eventuelle feil. */
export function profileFromForm(
  f: Form,
  base: Profile,
  uploadId: number | null,
): { p: Profile; errors: string[] } {
  const errors: string[] = [];
  const videos = linesToVideos(f.get("videos"));
  if (videos.bad.length)
    errors.push(`Disse videolenkene ble ikke forstått: ${videos.bad.join(", ")}`);
  const slug = slugify(f.get("slug") || f.get("name"));
  const url = (k: string): string => {
    const v = f.get(k).trim();
    if (v && !/^https?:\/\/[^\s"'<>]+$/i.test(v)) {
      errors.push(`Lenken i «${k}» må starte med https://`);
      return "";
    }
    return v;
  };
  const email = f.get("contact_email").trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.push("Kontakt-e-posten ser ikke riktig ut.");
  const p: Profile = {
    ...base,
    name: f.get("name").trim(),
    slug,
    hometown: f.get("hometown").trim(),
    genres: JSON.stringify(f.all("genres").filter((g) => (GENRE_KEYS as string[]).includes(g))),
    venues: JSON.stringify(f.all("venues").filter((v) => (VENUE_KEYS as string[]).includes(v))),
    members_count: Math.max(0, Math.min(30, Number(f.get("members_count")) || 0)),
    member_roles: langJson(f, "member_roles"),
    short_bio: langJson(f, "short_bio"),
    long_bio: langJson(f, "long_bio"),
    quotes: linesToQuotes(f.get("quotes")),
    videos: videos.json,
    image_id: f.get("use_upload") && uploadId ? uploadId : null,
    photo_url: url("photo_url"),
    photo_credit: f.get("photo_credit").trim(),
    compact_setup: langJson(f, "compact_setup"),
    stage_needs: langJson(f, "stage_needs"),
    set_length: langJson(f, "set_length"),
    tech_rider_url: url("tech_rider_url"),
    contact_email: email,
    website: url("website"),
    approved: f.get("approved") ? 1 : 0,
  };
  if (!p.name) errors.push("Bandnavnet kan ikke være tomt.");
  if (!slug) errors.push("Adressen (slug) kan ikke være tom.");
  return { p, errors };
}

/** Er adressen ledig (ikke brukt av et fast band eller en annen profil)? */
export async function slugFree(db: Db, slug: string, submissionId: number): Promise<boolean> {
  if (staticBands.some((b) => b.slug === slug)) return false;
  const row = await db.one<{ id: number }>(
    "SELECT id FROM band_profiles WHERE slug = ? AND submission_id != ?",
    [slug, submissionId],
  );
  return !row;
}

const en = (json: string): string => parseJson<Record<string, string>>(json, {})["en"] ?? "";
const no = (json: string): string => parseJson<Record<string, string>>(json, {})["no"] ?? "";

/** E-post til bandet med teksten til godkjenning. Kjell redigerer og sender selv. */
export function approvalMail(
  s: Submission,
  p: Profile,
  sender: string,
  siteOrigin: string,
): { subject: string; body: string } {
  const first = s.contact_person.split(/\s+/)[0] || s.contact_person;
  const parts = [
    `Hei ${first}!`,
    "",
    `Takk for at dere sendte inn. Jeg har lyttet meg gjennom det dere sendte, og jeg har skrevet en tekst om ${p.name || s.band_name} som skal stå på Nordshuffle og brukes når jeg tar kontakt med arrangører i Europa. Den er på engelsk, siden det er det de fleste arrangørene leser.`,
    "",
    "Les gjennom og si ærlig fra hvis noe er feil, overdrevet eller bare ikke høres ut som dere. Jeg retter gjerne. Ingenting blir publisert før dere har sagt ja.",
    "",
    "KORT TEKST",
    en(p.short_bio) || "(ikke skrevet ennå)",
    "",
    "LENGRE TEKST",
    en(p.long_bio) || "(ikke skrevet ennå)",
  ];
  if (no(p.short_bio) || no(p.long_bio)) {
    parts.push("", "PÅ NORSK", [no(p.short_bio), no(p.long_bio)].filter(Boolean).join("\n\n"));
  }
  if (en(p.member_roles)) parts.push("", "MEDLEMMER", en(p.member_roles));
  parts.push(
    "",
    `Siden blir liggende på ${siteOrigin}/bands/${p.slug || slugify(s.band_name)} når den er publisert.`,
    "",
    "Hilsen",
    sender,
  );
  return {
    subject: `Teksten om ${p.name || s.band_name} – vil dere se over?`,
    body: parts.join("\n"),
  };
}
