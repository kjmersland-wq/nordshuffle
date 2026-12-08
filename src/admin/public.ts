// Offentlige endepunkter som bruker databasen (kalles fra src/server.ts):
//   POST /api/band-innsending  tar imot bandskjemaet fra /no/join og lagrer det i submissions
//   POST /api/arrangor         tar imot arrangørskjemaet fra /join (alle språk) og lagrer det i organizer_leads
//   GET  /media/band/:id       viser et opplastet bilde, men bare hvis en publisert profil bruker det
import { type Env, loadSettings } from "./config";
import { type D1Like, Db, ago, ensureSchema } from "./db";
import { send as sendMail } from "./mailer";
import { b64d, b64e } from "./security";
import { getAppSettings, withSender } from "./store";
import { BAND_FORM } from "@/components/pages/band-form-no";
import { LANGS as SITE_LANGS } from "@/i18n/config";
import { parseLead, validateLead } from "@/lib/organizer-lead";
import {
  IMAGE_TYPES,
  MAX_STORED_IMAGE,
  parseSubmission,
  validateBand,
} from "@/lib/band-submission";

export const SUBMIT_PATH = "/api/band-innsending";
export const LEAD_PATH = "/api/arrangor";
export const MAX_PER_HOUR = 5;
const MAX_BODY = 12 * 1024 * 1024;

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

function dbOf(env: Env): Db | null {
  const d1 = env["DB"] as D1Like | undefined;
  return d1 && typeof d1.prepare === "function" ? new Db(d1) : null;
}

async function ipHash(req: Request, salt: string): Promise<string> {
  const ip = req.headers.get("cf-connecting-ip") ?? "?";
  const h = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`ns-innsending:${salt}:${ip}`),
  );
  return b64e(new Uint8Array(h)).slice(0, 22);
}

export function isPublicDbPath(pathname: string): boolean {
  return (
    pathname === SUBMIT_PATH || pathname === LEAD_PATH || /^\/media\/band\/\d+$/.test(pathname)
  );
}

export async function handlePublic(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const db = dbOf(env);
  if (url.pathname === SUBMIT_PATH) {
    if (request.method !== "POST") return json({ ok: false }, 405);
    if (!db) return json({ ok: false, errors: { _form: BAND_FORM.errors.send } }, 503);
    return submit(request, env, db);
  }
  if (url.pathname === LEAD_PATH) {
    if (request.method !== "POST") return json({ ok: false }, 405);
    if (!db) return json({ ok: false }, 503);
    return lead(request, env, db);
  }
  const m = /^\/media\/band\/(\d+)$/.exec(url.pathname);
  if (m && request.method === "GET" && db) return image(db, Number(m[1]));
  return new Response("Fant ikke siden.", { status: 404 });
}

async function submit(req: Request, env: Env, db: Db): Promise<Response> {
  // Bare skjema fra vår egen side (nettlesere sender alltid Origin på POST).
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return json({ ok: false }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) {
    return json({ ok: false, errors: { photoFile: BAND_FORM.errors.imageTooBig } }, 413);
  }
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return json({ ok: false, errors: { _form: BAND_FORM.errors.send } }, 400);
  }
  // Honningkrukke: feltet er skjult for mennesker. Svar «ok» så roboter ikke prøver igjen.
  if (String(fd.get("website") ?? "").trim()) return json({ ok: true });

  const errors = validateBand(fd);
  const file = fd.get("photoFile") as unknown;
  const upload =
    file && typeof file === "object" && "arrayBuffer" in file && (file as File).size > 0
      ? (file as File)
      : null;
  if (upload && !errors["photoFile"] && upload.size > MAX_STORED_IMAGE)
    errors["photoFile"] = BAND_FORM.errors.imageTooBig;
  if (Object.keys(errors).length) return json({ ok: false, errors }, 422);

  await ensureSchema(db);
  const s = loadSettings(env);
  const hash = await ipHash(req, s.sessionSecret);
  const recent = await db.one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM submissions WHERE ip_hash = ? AND created_at >= ?",
    [hash, ago({ minutes: 60 })],
  );
  if ((recent?.n ?? 0) >= MAX_PER_HOUR)
    return json({ ok: false, errors: { _form: BAND_FORM.errors.tooMany } }, 429);

  const row = parseSubmission(fd);
  const cols = Object.keys(row) as (keyof typeof row)[];
  const id = await db.run(
    `INSERT INTO submissions (${cols.join(", ")}, ip_hash) VALUES (${cols.map(() => "?").join(", ")}, ?)`,
    [...cols.map((k) => row[k]), hash],
  );
  if (upload && IMAGE_TYPES.has(upload.type)) {
    const data = b64e(new Uint8Array(await upload.arrayBuffer()));
    await db.run("INSERT INTO submission_images (submission_id, mime, data) VALUES (?, ?, ?)", [
      id,
      upload.type,
      data,
    ]);
  }
  await notify(db, env, req, id, row.band_name, row.region, row.contact_person, row.email).catch(
    (e: unknown) => {
      console.error("[innsending] varsel feilet", e);
    },
  );
  return json({ ok: true, id });
}

/** Kort e-post til Kjell om at et band har sendt inn. Sendes bare hvis e-post er koblet til og en adresse er satt. */
async function notify(
  db: Db,
  env: Env,
  req: Request,
  id: number,
  band: string,
  region: string,
  person: string,
  email: string,
): Promise<void> {
  const s = loadSettings(env);
  const a = await getAppSettings(db, s);
  if (!a.notifyEmail || s.provider === "copy") return;
  const link = `${new URL(req.url).origin}/admin/innsendinger/${id}`;
  const body = [
    `${band} (${region}) har sendt inn skjemaet.`,
    "",
    `Kontaktperson: ${person} <${email}>`,
    "",
    `Les alt og rediger her: ${link}`,
    "",
    "Ingenting er publisert. Profilen blir først synlig når du har redigert teksten, bandet har godkjent den og du trykker Publiser.",
  ].join("\n");
  await sendMail(withSender(s, a), a.notifyEmail, `Ny innsending: ${band}`.slice(0, 120), body);
}

/** Arrangørskjemaet på /join (alle språk). Feil sendes som koder; nettleseren viser teksten på riktig språk. */
async function lead(req: Request, env: Env, db: Db): Promise<Response> {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return json({ ok: false }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > 64 * 1024) return json({ ok: false }, 413);
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return json({ ok: false }, 400);
  }
  if (String(fd.get("website") ?? "").trim()) return json({ ok: true }); // honningkrukke
  const errors = validateLead(fd);
  if (Object.keys(errors).length) return json({ ok: false, errors }, 422);

  await ensureSchema(db);
  const s = loadSettings(env);
  const hash = await ipHash(req, s.sessionSecret);
  const recent = await db.one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM organizer_leads WHERE ip_hash = ? AND created_at >= ?",
    [hash, ago({ minutes: 60 })],
  );
  if ((recent?.n ?? 0) >= MAX_PER_HOUR) return json({ ok: false, reason: "tooMany" }, 429);

  const langRaw = String(fd.get("lang") ?? "");
  const lang = (SITE_LANGS as readonly string[]).includes(langRaw) ? langRaw : "en";
  const row = parseLead(fd, lang);
  const cols = Object.keys(row) as (keyof typeof row)[];
  const id = await db.run(
    `INSERT INTO organizer_leads (${cols.join(", ")}, ip_hash) VALUES (${cols.map(() => "?").join(", ")}, ?)`,
    [...cols.map((k) => row[k]), hash],
  );
  const where = [row.city, row.country].filter(Boolean).join(", ");
  await sendNotice(db, env, `Ny arrangør: ${row.org_name}`, [
    `${row.org_name} (${row.type === "club" ? "klubb" : "festival"}, ${where}) har fylt ut arrangørskjemaet.`,
    "",
    `${row.contact_name ? row.contact_name + " " : ""}<${row.email}>`,
    row.web,
    "",
    row.message ? `Melding:\n${row.message}\n` : "",
    `Se henvendelsen: ${new URL(req.url).origin}/admin/henvendelser/${id}`,
  ]).catch((e: unknown) => console.error("[arrangør] varsel feilet", e));
  return json({ ok: true, id });
}

/** Kort varsel til Kjell (adressen under Innstillinger). Sendes bare når e-post er koblet til. */
async function sendNotice(db: Db, env: Env, subject: string, lines: string[]): Promise<void> {
  const s = loadSettings(env);
  const a = await getAppSettings(db, s);
  if (!a.notifyEmail || s.provider === "copy") return;
  await sendMail(withSender(s, a), a.notifyEmail, subject.slice(0, 120), lines.join("\n"));
}

async function image(db: Db, id: number): Promise<Response> {
  await ensureSchema(db);
  const row = await db.one<{ mime: string; data: string }>(
    "SELECT i.mime, i.data FROM submission_images i JOIN band_profiles p ON p.image_id = i.id WHERE i.id = ? AND p.published = 1",
    [id],
  );
  if (!row) return new Response("Fant ikke bildet.", { status: 404 });
  return new Response(b64d(row.data) as Uint8Array<ArrayBuffer>, {
    headers: {
      "Content-Type": row.mime,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
