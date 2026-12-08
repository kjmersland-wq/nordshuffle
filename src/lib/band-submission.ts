// Felles for bandskjemaet (/no/join): validering brukes både i nettleseren og på serveren (/api/band-innsending),
// og parseSubmission gjør skjemadata om til en rad for tabellen submissions.
import { BAND_FORM } from "@/components/pages/band-form-no";

export type Errors = Record<string, string>;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isUrl = (v: string): boolean => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};
const YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);
export const isYouTube = (v: string): boolean => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && YT_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
};
/** Henter video-ID-en fra en YouTube-lenke (watch?v=, youtu.be/, shorts/, embed/, live/). */
export function youTubeId(v: string): string {
  if (!isYouTube(v)) return "";
  const u = new URL(v);
  const id =
    u.hostname === "youtu.be"
      ? u.pathname.slice(1)
      : (u.searchParams.get("v") ??
        u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ??
        "");
  return /^[\w-]{6,20}$/.test(id) ? id : "";
}

export const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE = 10 * 1024 * 1024;
/** Det serveren lagrer (D1 tåler ca. 2 MB per verdi; bildet lagres som base64). Nettleseren skalerer ned først. */
export const MAX_STORED_IMAGE = 1_400_000;
export const MAX_MEMBERS = 12;

/** Lengdegrenser per felt (tegn). */
export const LIMITS: Record<string, number> = {
  bandName: 120,
  region: 120,
  description: 6000,
  feedback: 3000,
  video1: 300,
  video2: 300,
  songs: 2000,
  releases: 2000,
  photoLink: 500,
  photographer: 120,
  people: 2,
  tech: 3000,
  contactPerson: 120,
  email: 200,
  phone: 30,
  message: 3000,
  memberName: 120,
  memberRole: 120,
  memberAbout: 600,
};

type Fd = { get(k: string): FormDataEntryValue | null };

const fileOf = (fd: Fd): File | null => {
  const f = fd.get("photoFile");
  return typeof f === "object" && f !== null && (f as File).size > 0 ? (f as File) : null;
};

/** Validerer bandskjemaet (bare på norsk). */
export function validateBand(fd: Fd): Errors {
  const E = BAND_FORM.errors;
  const e: Errors = {};
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  for (const k of [
    "bandName",
    "region",
    "description",
    "video1",
    "people",
    "contactPerson",
    "email",
  ])
    if (!get(k)) e[k] = E.required;
  for (const k of ["video1", "video2"]) if (get(k) && !isYouTube(get(k))) e[k] = E.youtube;
  const songs = get("songs")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (songs.some((l) => !isYouTube(l))) e["songs"] = E.youtubeLines;
  const n = Math.min(Number(get("memberCount")) || 0, MAX_MEMBERS);
  let members = 0;
  for (let i = 0; i < n; i++) {
    const name = get(`member${i}Name`);
    const role = get(`member${i}Role`);
    if (name && !role) e[`member${i}Role`] = E.memberRole;
    if (name && role) members++;
  }
  if (!members && !e["member0Role"]) e["member0Name"] = E.members;
  if (get("people") && !/^\d{1,2}$/.test(get("people"))) e["people"] = E.people;
  if (get("email") && !EMAIL_RE.test(get("email"))) e["email"] = E.email;
  if (get("phone") && !/^\+?[\d\s()-]{8,20}$/.test(get("phone"))) e["phone"] = E.phone;
  const file = fileOf(fd);
  if (file && (!IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE)) e["photoFile"] = E.image;
  if (get("photoLink") && !isUrl(get("photoLink"))) e["photoLink"] = E.url;
  if (!file && !get("photoLink")) e["photoFile"] = E.photo;
  if ((file || get("photoLink")) && !get("photographer")) e["photographer"] = E.photographer;
  for (const [k, max] of Object.entries(LIMITS)) {
    if (k.startsWith("member")) continue;
    if (!e[k] && get(k).length > max) e[k] = E.tooLong;
  }
  for (let i = 0; i < n; i++) {
    for (const f of ["Name", "Role", "About"] as const) {
      const k = `member${i}${f}`;
      if (!e[k] && get(k).length > (LIMITS[`member${f}`] ?? 600)) e[k] = E.tooLong;
    }
  }
  return e;
}

export interface Member {
  name: string;
  role: string;
  about: string;
}

/** Råteksten fra bandet, slik den lagres i submissions. Vises bare i admin. */
export interface SubmissionInput {
  band_name: string;
  region: string;
  description: string;
  members: string; // JSON Member[]
  feedback: string;
  video1: string;
  video2: string;
  songs: string;
  releases: string;
  photo_link: string;
  photographer: string;
  people: string;
  compact: string; // "1" eller ""
  tech: string;
  contact_person: string;
  email: string;
  phone: string;
  message: string;
}

export function parseSubmission(fd: Fd): SubmissionInput {
  const get = (k: string) =>
    String(fd.get(k) ?? "")
      .replace(/\r\n/g, "\n")
      .trim();
  const n = Math.min(Number(get("memberCount")) || 0, MAX_MEMBERS);
  const members: Member[] = [];
  for (let i = 0; i < n; i++) {
    const m = {
      name: get(`member${i}Name`),
      role: get(`member${i}Role`),
      about: get(`member${i}About`),
    };
    if (m.name || m.role || m.about) members.push(m);
  }
  return {
    band_name: get("bandName"),
    region: get("region"),
    description: get("description"),
    members: JSON.stringify(members),
    feedback: get("feedback"),
    video1: get("video1"),
    video2: get("video2"),
    songs: get("songs"),
    releases: get("releases"),
    photo_link: get("photoLink"),
    photographer: get("photographer"),
    people: get("people"),
    compact: get("compact") ? "1" : "",
    tech: get("tech"),
    contact_person: get("contactPerson"),
    email: get("email").toLowerCase(),
    phone: get("phone"),
    message: get("message"),
  };
}

/** URL-vennlig slug: «Sørlandsk Shuffle» → «sorlandsk-shuffle». */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[æä]/g, "ae")
    .replace(/[øö]/g, "o")
    .replace(/å/g, "a")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
