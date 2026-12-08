// /admin: skjult adminpanel (arrangører, band, maler, utsendelser). Server-rendret HTML, helt atskilt fra den
// offentlige React-siden. Kalles fra src/server.ts for alle forespørsler under /admin.
import STYLE from "./admin.css?raw";
import CLIENT_JS from "./admin-browser.js?raw";
import {
  type Env,
  type Settings,
  DAILY_LIMIT,
  FOLLOWUP_MIN_DAYS,
  LOGIN_MAX_FAILS,
  LOGIN_WINDOW_MIN,
  ORGANIZER_PAUSE_DAYS,
  SESSION_HOURS,
  loadSettings,
} from "./config";
import { type D1Like, Db, type Param, ago, ensureSchema, now, parseTs, today } from "./db";
import { COUNTED, check, checkText, sentToday, suggestKind } from "./guards";
import { COUNTRIES, REPLIES, STATUSES, TYPES } from "./labels";
import {
  DEFAULT_LANG_BY_COUNTRY,
  KIND_SHORT,
  LANGS,
  type Kind,
  type Lang,
  fieldsFor,
  isKind,
  isLang,
  render,
  wordCount,
} from "./mail-templates";
import { send as sendMail } from "./mailer";
import { b64d, checkLogin, newToken, sign, unsign } from "./security";
import {
  getAppSettings,
  getTemplate,
  resetTemplate,
  saveSetting,
  saveTemplate,
  withSender,
} from "./store";
import type { Band, EventRow, Organizer, Outreach } from "./types";
import * as V from "./views";
import { type Profile, type Submission, SUBMISSION_STATUS, missingForPublish } from "./profiles";
import { approvalMail, defaultProfile, profileFromForm, slugFree } from "./submissions";
import { submissionPage, submissionsPage } from "./submission-views";
import { LEAD_STATUS, type Lead, leadPage, leadsPage } from "./lead-views";

const A = V.A;
const SESSION_COOKIE = "ns_admin";
const PRE_COOKIE = "ns_admin_pre";
const ORG_FIELDS = [
  "country",
  "type",
  "name",
  "city",
  "website",
  "email",
  "alt_email",
  "facebook",
  "contact_person",
  "language",
  "capacity",
  "genre",
  "festival_date",
  "deadline",
  "status",
  "notes",
  "next_followup",
  "in_list",
] as const;
type OrgField = (typeof ORG_FIELDS)[number];
const CSV_FIELDS = [
  "country",
  "type",
  "name",
  "city",
  "website",
  "booking_email",
  "alt_email",
  "facebook",
  "contact_person",
  "language",
  "capacity",
  "genre",
  "festival_date",
  "deadline",
  "status",
  "notes",
] as const;
/** Gamle statuskoder (fra Python-versjonen) som kan dukke opp i CSV-import. */
const LEGACY_STATUS: Record<string, string> = { spurt: "sendt1", ja: "interessert" };
const QUOTA_PREFIX = "Dagens kvote";

const SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; " +
    "form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
};

class CsrfError extends Error {}
class LoginRequired extends Error {}

interface Ctx {
  req: Request;
  url: URL;
  path: string;
  db: Db;
  s: Settings;
  user: string | null;
  csrf: string;
  cookies: Record<string, string>;
}

// ---------- hjelpere ----------

const has = (map: object, k: string): boolean => Object.hasOwn(map, k);

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) {
      try {
        out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        /* ugyldig cookie ignoreres */
      }
    }
  }
  return out;
}

function cookie(name: string, value: string, s: Settings, maxAge: number): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${A}`,
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Strict",
    s.cookieSecure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

function respond(
  body: string,
  status = 200,
  type = "text/html; charset=utf-8",
  extra: HeadersInit = {},
): Response {
  const h = new Headers({ ...SECURITY_HEADERS, "Content-Type": type });
  for (const [k, v] of new Headers(extra)) h.append(k, v);
  return new Response(body, { status, headers: h });
}

function go(path: string, q: Record<string, string> = {}, setCookies: string[] = []): Response {
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  const h = new Headers({ ...SECURITY_HEADERS, Location: A + path + (qs ? `?${qs}` : "") });
  for (const c of setCookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: h });
}

function view(c: Ctx, extra: { msg?: string; err?: string } = {}): V.View {
  return {
    user: c.user,
    csrf: c.csrf,
    provider: c.s.provider,
    path: c.path,
    msg: extra.msg ?? c.url.searchParams.get("msg") ?? "",
    err: extra.err ?? c.url.searchParams.get("err") ?? "",
  };
}

const page = (body: string, status = 200): Response => respond(body, status);

type Form = { get(k: string): string; all(k: string): string[]; file(k: string): File | null };

async function readForm(req: Request): Promise<Form> {
  const fd = await req.formData();
  return {
    get: (k) => {
      const v = fd.get(k);
      return typeof v === "string" ? v : "";
    },
    all: (k) => fd.getAll(k).filter((v): v is string => typeof v === "string"),
    file: (k) => {
      const v = fd.get(k) as unknown;
      return v && typeof v === "object" && "text" in v ? (v as File) : null;
    },
  };
}

async function formWithCsrf(c: Ctx): Promise<Form> {
  const form = await readForm(c.req);
  if (!c.csrf || form.get("csrf") !== c.csrf) throw new CsrfError();
  return form;
}

const ip = (req: Request): string => req.headers.get("cf-connecting-ip") ?? "?";
const addDays = (days: number): string =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// ---------- registerhjelpere ----------

function orgFromForm(get: (k: string) => string): Record<OrgField, string> {
  const o = Object.fromEntries(ORG_FIELDS.map((k) => [k, (get(k) ?? "").trim()])) as Record<
    OrgField,
    string
  >;
  o.country = has(COUNTRIES, o.country.toUpperCase()) ? o.country.toUpperCase() : "PL";
  o.type = has(TYPES, o.type) ? o.type : "festival";
  o.status = LEGACY_STATUS[o.status] ?? o.status;
  o.status = has(STATUSES, o.status) ? o.status : "ny";
  o.language = isLang(o.language) ? o.language : (DEFAULT_LANG_BY_COUNTRY[o.country] ?? "en");
  o.email = o.email.toLowerCase();
  o.alt_email = o.alt_email.toLowerCase();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.next_followup)) o.next_followup = "";
  o.in_list = o.in_list ? "1" : "";
  return o;
}

const BAND_FIELDS = [
  "name",
  "genre",
  "hometown",
  "page_url",
  "epk_url",
  "youtube_urls",
  "periods",
  "image_url",
] as const;
type BandInput = Record<(typeof BAND_FIELDS)[number] | "bio", string>;

function bandFromForm(form: Form): BandInput {
  const b = Object.fromEntries(BAND_FIELDS.map((k) => [k, form.get(k).trim()])) as BandInput;
  b.youtube_urls = b.youtube_urls
    .split(/\r?\n/)
    .map((u) => u.trim())
    .filter(Boolean)
    .join("\n");
  const bio: Record<string, string> = {};
  for (const l of Object.keys(LANGS)) {
    const t = form.get(`bio_${l}`).trim();
    if (t) bio[l] = t;
  }
  b.bio = JSON.stringify(bio);
  return b;
}

async function addEvent(db: Db, oid: number, text: string, kind = "info"): Promise<void> {
  await db.run("INSERT INTO events (organizer_id, at, kind, text) VALUES (?, ?, ?, ?)", [
    oid,
    now(),
    kind,
    text,
  ]);
}

async function statusSideEffects(
  db: Db,
  oid: number,
  status: string,
  email: string,
): Promise<void> {
  if (status === "avmeldt" && email) {
    await db.run("INSERT OR IGNORE INTO suppressions (email, at) VALUES (?, ?)", [
      email.toLowerCase(),
      now(),
    ]);
  }
  if (["interessert", "nei", "avmeldt", "booket", "oppfolging"].includes(status)) {
    await db.run("UPDATE organizers SET next_followup = '' WHERE id = ?", [oid]);
  }
}

async function insertOrg(db: Db, o: Record<OrgField, string>): Promise<number> {
  const ts = now();
  return db.run(
    `INSERT INTO organizers (${ORG_FIELDS.join(", ")}, created_at, updated_at) VALUES (${ORG_FIELDS.map(() => "?").join(", ")}, ?, ?)`,
    [...ORG_FIELDS.map((k) => o[k]), ts, ts],
  );
}

export function parseCsv(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"' && field === "") q = true;
    else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

const csvCell = (v: string, d: string): string =>
  /["\r\n]/.test(v) || v.includes(d) ? `"${v.replace(/"/g, '""')}"` : v;

export async function importRows(
  db: Db,
  input: string,
): Promise<{ added: number; skipped: number; errors: string[] }> {
  const text = input.replace(/^\uFEFF/, "").trim();
  if (!text) return { added: 0, skipped: 0, errors: ["Ingen data."] };
  const first = text.split(/\r?\n/)[0] ?? "";
  const delim = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const [head = [], ...rows] = parseCsv(text, delim);
  const keys = head.map((h) => h.trim().toLowerCase());
  let added = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const [n, cells] of rows.entries()) {
    const line = n + 2;
    const row: Record<string, string> = {};
    keys.forEach((k, i) => (row[k] = (cells[i] ?? "").trim()));
    if (row["booking_email"] && !row["email"]) row["email"] = row["booking_email"];
    const o = orgFromForm((k) => row[k] ?? "");
    if (!o.name) {
      errors.push(`linje ${line}: mangler navn`);
      continue;
    }
    if (!has(COUNTRIES, (row["country"] ?? "").toUpperCase())) {
      errors.push(`linje ${line}: ukjent land «${row["country"] ?? ""}»`);
      continue;
    }
    if (
      await db.one("SELECT id FROM organizers WHERE country = ? AND lower(name) = lower(?)", [
        o.country,
        o.name,
      ])
    ) {
      skipped++;
      continue;
    }
    const id = await insertOrg(db, o);
    await addEvent(db, id, "Importert fra CSV.");
    added++;
  }
  return { added, skipped, errors };
}

function filters(url: URL): { where: string; params: Param[]; f: V.Filters; query: string } {
  const q = url.searchParams;
  const f: V.Filters = {
    land: q.get("land") ?? "",
    type: q.get("type") ?? "",
    by: q.get("by") ?? "",
    sjanger: q.get("sjanger") ?? "",
    status: q.get("status") ?? "",
    q: q.get("q") ?? "",
  };
  const where: string[] = [];
  const params: Param[] = [];
  const add = (sql: string, ...p: Param[]): void => {
    where.push(sql);
    params.push(...p);
  };
  if (f.land) add("country = ?", f.land);
  if (f.type) add("(type = ? OR type = 'both')", f.type);
  if (f.by) add("city LIKE ?", `%${f.by}%`);
  if (f.sjanger) add("genre LIKE ?", `%${f.sjanger}%`);
  if (f.status) add("status = ?", f.status);
  if (f.q) {
    const like = `%${f.q}%`;
    add(
      "(name LIKE ? OR city LIKE ? OR email LIKE ? OR alt_email LIKE ? OR contact_person LIKE ? OR notes LIKE ? OR genre LIKE ?)",
      ...Array<string>(7).fill(like),
    );
  }
  const query = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  return { where: where.length ? ` WHERE ${where.join(" AND ")}` : "", params, f, query };
}

const getOrg = (db: Db, id: number): Promise<Organizer | null> =>
  db.one<Organizer>("SELECT * FROM organizers WHERE id = ?", [id]);
const getBand = (db: Db, id: string | number | null): Promise<Band | null> =>
  /^\d+$/.test(String(id ?? ""))
    ? db.one<Band>("SELECT * FROM bands WHERE id = ?", [Number(id)])
    : Promise.resolve(null);
const bandList = (db: Db): Promise<Pick<Band, "id" | "name">[]> =>
  db.all("SELECT id, name FROM bands ORDER BY name");

// ---------- innlogging ----------

async function loginForm(c: Ctx): Promise<Response> {
  if (c.user) return go("");
  const token = newToken();
  const pre = await sign(
    { c: token, x: Date.now() / 1000 + 3600 },
    c.s.sessionSecret || "unconfigured",
  );
  return respond(V.loginPage(view(c), token, c.s.configured), 200, undefined, {
    "Set-Cookie": cookie(PRE_COOKIE, pre, c.s, 3600),
  });
}

async function login(c: Ctx): Promise<Response> {
  const form = await readForm(c.req);
  const pre = await unsign(c.cookies[PRE_COOKIE], c.s.sessionSecret || "unconfigured");
  if (!pre || form.get("csrf") !== pre["c"]) throw new CsrfError();
  if (!c.s.configured)
    return go("/login", {
      err: "Innlogging er ikke satt opp ennå (ADMIN_EMAIL og ADMIN_PASSWORD).",
    });
  const addr = ip(c.req);
  const fails = await c.db.one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND ok = 0 AND at >= ?",
    [addr, ago({ minutes: LOGIN_WINDOW_MIN })],
  );
  if (Number(fails?.n ?? 0) >= LOGIN_MAX_FAILS) {
    return go("/login", { err: `For mange forsøk. Vent ${LOGIN_WINDOW_MIN} minutter.` });
  }
  const good = await checkLogin(
    form.get("email"),
    form.get("password"),
    c.s.adminEmail,
    c.s.adminPassword,
  );
  await c.db.run("INSERT INTO login_attempts (ip, at, ok) VALUES (?, ?, ?)", [
    addr,
    now(),
    good ? 1 : 0,
  ]);
  await c.db.run("DELETE FROM login_attempts WHERE at < ?", [ago({ days: 7 })]);
  if (!good) return go("/login", { err: "Feil e-post eller passord." });
  const sess = await sign(
    { e: c.s.adminEmail, c: newToken(), x: Date.now() / 1000 + SESSION_HOURS * 3600 },
    c.s.sessionSecret,
  );
  return go("", {}, [
    cookie(SESSION_COOKIE, sess, c.s, SESSION_HOURS * 3600),
    cookie(PRE_COOKIE, "", c.s, 0),
  ]);
}

// ---------- 1. Oversikt ----------

function mondayUtc(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10) + " 00:00:00";
}

async function overview(c: Ctx): Promise<Response> {
  const a = await getAppSettings(c.db, c.s);
  const rows = await c.db.all<{ country: string; type: string; n: number }>(
    "SELECT country, type, COUNT(*) AS n FROM organizers GROUP BY country, type",
  );
  const per: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    const p = (per[r.country] ??= {});
    p[r.type] = (p[r.type] ?? 0) + Number(r.n);
  }
  const num = async (sql: string, p: Param[] = []): Promise<number> =>
    Number((await c.db.one<{ n: number }>(sql, p))?.n ?? 0);
  const t = today();
  const sc = await c.db.all<{ status: string; n: number }>(
    "SELECT status, COUNT(*) AS n FROM organizers GROUP BY status",
  );
  return page(
    V.overviewPage(view(c), {
      per,
      week: await num(
        `SELECT COUNT(*) AS n FROM outreach WHERE status IN ${COUNTED} AND sent_at >= ?`,
        [mondayUtc()],
      ),
      awaiting: await num(
        "SELECT COUNT(*) AS n FROM organizers WHERE status IN ('sendt1','oppfolging')",
      ),
      interested: await c.db.all(
        "SELECT o.id, o.name, o.country FROM organizers o WHERE o.status = 'interessert' AND NOT EXISTS " +
          `(SELECT 1 FROM outreach x WHERE x.organizer_id = o.id AND x.kind = 'interest' AND x.status IN ${COUNTED}) ORDER BY o.name`,
      ),
      dueToday: await c.db.all(
        "SELECT id, name, country, next_followup FROM organizers WHERE status = 'sendt1' AND next_followup != '' " +
          "AND next_followup <= ? ORDER BY next_followup, name",
        [t],
      ),
      queuedToday: await num(
        "SELECT COUNT(*) AS n FROM outreach WHERE status = 'queued' AND scheduled_for <= ?",
        [t],
      ),
      sentToday: await sentToday(c.db),
      dailyLimit: a.dailyLimit,
      failed: await num("SELECT COUNT(*) AS n FROM outreach WHERE status = 'failed'"),
      statusCounts: Object.fromEntries(sc.map((r) => [r.status, Number(r.n)])),
    }),
  );
}

// ---------- utkast og sending ----------

type Wizard = V.ComposeData["wizard"];

interface ComposeOpts {
  kind: string;
  lang: string;
  bandId: string;
  grunn: string;
  queueId: number;
  wizard: Wizard;
  edited?: { subject: string; body: string; textBlocks: string[] };
}

function wizardFrom(get: (k: string) => string | null): Wizard {
  const ids = (get("ids") ?? "")
    .split(",")
    .filter((x) => /^\d+$/.test(x))
    .map(Number);
  const pos = Number(get("pos") ?? 0);
  const total = Number(get("total") ?? 0);
  return pos > 0 && total > 0 ? { ids, pos, total } : null;
}

async function composeView(
  c: Ctx,
  o: Organizer,
  opts: ComposeOpts,
  status = 200,
): Promise<Response> {
  const a = await getAppSettings(c.db, c.s);
  const kind: Kind = isKind(opts.kind) ? opts.kind : "permission";
  const lang: Lang = isLang(opts.lang) ? opts.lang : "en";
  let band = await getBand(c.db, opts.bandId);
  const g = await check(c.db, o, kind, band, {
    dailyLimit: a.dailyLimit,
    ignoreQueueId: opts.queueId,
  });
  const prev = g.previous;
  if (kind === "followup" && prev && !band && prev.band_id)
    band = await getBand(c.db, prev.band_id);
  const { tpl, custom } = await getTemplate(c.db, kind, lang);
  const draft = render(
    tpl,
    fieldsFor(lang, o, band, {
      grunn: opts.grunn,
      lastDate: prev ? prev.sent_at.slice(0, 10).split("-").reverse().join(".") : "",
      previousSubject: prev?.subject ?? "",
      signature: a.signature,
    }),
  );
  const subject = opts.edited?.subject ?? draft.subject;
  const body = opts.edited?.body ?? draft.body;
  const otherBlocks = g.blocks.filter((b) => !b.startsWith(QUOTA_PREFIX));
  return page(
    V.composePage(view(c), {
      o,
      kind,
      lang,
      band,
      bands: await bandList(c.db),
      g,
      canSend: g.blocks.length === 0,
      canQueue: otherBlocks.length === 0,
      subject,
      body,
      textBlocks: opts.edited?.textBlocks ?? [],
      grunn: opts.grunn,
      words: wordCount(body),
      template: `${kind}/${lang}${custom ? " (redigert)" : ""}`,
      queueId: opts.queueId,
      wizard: opts.wizard,
    }),
    status,
  );
}

async function preview(c: Ctx, oid: number): Promise<Response> {
  const o = await getOrg(c.db, oid);
  if (!o) return go("/arrangorer", { err: "Fant ikke arrangøren." });
  const q = c.url.searchParams;
  const ko = Number(q.get("ko") ?? 0);
  if (ko) {
    const x = await c.db.one<Outreach>(
      "SELECT * FROM outreach WHERE id = ? AND organizer_id = ? AND status = 'queued'",
      [ko, oid],
    );
    if (!x) return go("/utsendelser", { err: "Fant ikke e-posten i køen." });
    if (!q.get("kind")) {
      return composeView(c, o, {
        kind: x.kind,
        lang: x.language,
        bandId: String(x.band_id ?? ""),
        grunn: "",
        queueId: ko,
        wizard: null,
        edited: { subject: x.subject, body: x.body, textBlocks: [] },
      });
    }
  }
  return composeView(c, o, {
    kind: q.get("kind") || suggestKind(o) || "permission",
    lang: q.get("lang") || o.language || "en",
    bandId: q.get("band_id") ?? "",
    grunn: q.get("grunn") ?? "",
    queueId: ko,
    wizard: wizardFrom((k) => q.get(k)),
  });
}

function nextWizard(w: Wizard, bandId: string, msg: string, oid: number): Response {
  if (w && w.ids.length) {
    return go("/utsendelse/utkast", {
      band_id: bandId,
      ids: w.ids.join(","),
      pos: String(w.pos + 1),
      total: String(w.total),
      msg,
    });
  }
  if (w) return go("/utsendelse", { msg: `${msg} Ferdig med utvalget.` });
  return go(`/arrangorer/${oid}`, { msg });
}

async function sendOutreach(c: Ctx, oid: number): Promise<Response> {
  const form = await formWithCsrf(c);
  const o = await getOrg(c.db, oid);
  if (!o) return go("/arrangorer", { err: "Fant ikke arrangøren." });
  const a = await getAppSettings(c.db, c.s);
  const kind = form.get("kind");
  const lang0 = form.get("lang");
  const lang: Lang = isLang(lang0) ? lang0 : "en";
  const subject = form.get("subject").trim();
  const body = form.get("body").replace(/\r\n/g, "\n").trim();
  const bandId = form.get("band_id");
  const band = await getBand(c.db, bandId);
  const queueId = Number(form.get("queue_id") || 0);
  const action = form.get("action") === "queue" ? "queue" : "send";
  const wizard = wizardFrom((k) => form.get(k) || null);
  const template = form.get("template").slice(0, 60) || `${kind}/${lang}`;

  const g = await check(c.db, o, kind, band, { dailyLimit: a.dailyLimit, ignoreQueueId: queueId });
  const blocking =
    action === "queue" ? g.blocks.filter((b) => !b.startsWith(QUOTA_PREFIX)) : g.blocks;
  const textBlocks = checkText(subject, body, lang);
  if (blocking.length || textBlocks.length || !isKind(kind)) {
    return composeView(
      c,
      o,
      { kind, lang, bandId, grunn: "", queueId, wizard, edited: { subject, body, textBlocks } },
      400,
    );
  }
  const to = o.email.trim();
  const ts = now();

  if (action === "queue") {
    const when = addDays(1);
    if (queueId) {
      await c.db.run(
        "UPDATE outreach SET subject = ?, body = ?, scheduled_for = ?, sent_at = ? WHERE id = ?",
        [subject, body, when, ts, queueId],
      );
    } else {
      await c.db.run(
        "INSERT INTO outreach (organizer_id, band_id, kind, language, template, to_email, subject, body, provider, status, scheduled_for, sent_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'kø', 'queued', ?, ?)",
        [oid, band ? band.id : null, kind, lang, template, to, subject, body, when, ts],
      );
    }
    await addEvent(c.db, oid, `${KIND_SHORT[kind]} lagt i kø til ${when}.`);
    return nextWizard(wizard, bandId, `Lagt i kø til ${when}.`, oid);
  }

  let provider = "manuell";
  let status: "sent" | "manual" | "failed" = "manual";
  let error = "";
  if (c.s.provider !== "copy") {
    const r = await sendMail(withSender(c.s, a), to, subject, body);
    provider = r.provider;
    status = r.status;
    error = r.error;
  }
  if (queueId) await c.db.run("DELETE FROM outreach WHERE id = ? AND status = 'queued'", [queueId]);
  await c.db.run(
    "INSERT INTO outreach (organizer_id, band_id, kind, language, template, to_email, subject, body, provider, status, error, sent_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      oid,
      band ? band.id : null,
      kind,
      lang,
      template,
      to,
      subject,
      body,
      provider,
      status,
      error,
      ts,
    ],
  );
  if (status === "failed") {
    await addEvent(c.db, oid, `Sending FEILET (${KIND_SHORT[kind]}): ${error}`);
    return go(`/arrangorer/${oid}`, { err: `Sending feilet: ${error}` });
  }
  const newStatus =
    kind === "permission" && ["ny", "sendt1"].includes(o.status)
      ? "sendt1"
      : kind === "followup" && o.status === "sendt1"
        ? "oppfolging"
        : o.status;
  const follow = kind === "permission" ? addDays(FOLLOWUP_MIN_DAYS) : "";
  await c.db.run(
    "UPDATE organizers SET status = ?, next_followup = ?, updated_at = ? WHERE id = ?",
    [newStatus, follow, ts, oid],
  );
  const how = status === "manual" ? "registrert som sendt manuelt" : `sendt via ${provider}`;
  await addEvent(
    c.db,
    oid,
    `${KIND_SHORT[kind]} ${how} til ${to}${band ? ` (band: ${band.name})` : ""}.${error ? ` ${error}` : ""}`,
  );
  return nextWizard(wizard, bandId, `${KIND_SHORT[kind]} ${how}.`, oid);
}

// ---------- 5. veiviser ----------

async function wizard(c: Ctx): Promise<Response> {
  const a = await getAppSettings(c.db, c.s);
  const { where, params, f } = filters(c.url);
  const bandId = c.url.searchParams.get("band_id") ?? "";
  const searched = c.url.searchParams.has("vis");
  const rows: V.Candidate[] = [];
  if (searched) {
    // Rask forhåndssjekk for hele lista (få spørringer). Full sjekk kjøres igjen for hvert utkast og før sending.
    const orgs = await c.db.all<Organizer>(
      `SELECT * FROM organizers${where} ORDER BY country, name`,
      params,
    );
    const supp = new Set(
      (await c.db.all<{ email: string }>("SELECT email FROM suppressions")).map((r) => r.email),
    );
    const sent = await c.db.all<
      Pick<Outreach, "organizer_id" | "to_email" | "kind" | "sent_at" | "reply">
    >(
      `SELECT organizer_id, to_email, kind, sent_at, reply FROM outreach WHERE status IN ${COUNTED} ORDER BY sent_at DESC`,
    );
    const queued = new Set(
      (
        await c.db.all<{ organizer_id: number }>(
          "SELECT organizer_id FROM outreach WHERE status = 'queued'",
        )
      ).map((r) => r.organizer_id),
    );
    const pauseFrom = ago({ days: ORGANIZER_PAUSE_DAYS });
    const band = await getBand(c.db, bandId);
    for (const o of orgs) {
      const kind = suggestKind(o);
      const blocks: string[] = [];
      const email = o.email.toLowerCase();
      if (!email) blocks.push("Mangler e-post.");
      if (o.status === "avmeldt" || supp.has(email)) blocks.push("Avmeldt.");
      if (o.status === "nei") blocks.push("Har svart nei.");
      if (queued.has(o.id)) blocks.push("Ligger allerede i kø.");
      const mine = sent.filter((x) => x.organizer_id === o.id);
      if (kind === "permission") {
        if (mine.some((x) => x.sent_at >= pauseFrom))
          blocks.push(`${ORGANIZER_PAUSE_DAYS} dagers pause.`);
        else if (
          email &&
          sent.some(
            (x) =>
              x.to_email.toLowerCase() === email &&
              x.organizer_id !== o.id &&
              x.sent_at >= pauseFrom,
          )
        ) {
          blocks.push("Samme e-postadresse fikk e-post nylig (30 dagers pause).");
        }
      }
      if (kind === "followup") {
        const first = mine.find((x) => x.kind === "permission");
        if (!first) blocks.push("Ingen 1. henvendelse registrert.");
        else if ((Date.now() - parseTs(first.sent_at)) / 86_400_000 < FOLLOWUP_MIN_DAYS) {
          blocks.push(`Oppfølging tidligst ${FOLLOWUP_MIN_DAYS} dager etter 1. henvendelse.`);
        } else if (first.reply) blocks.push("Har svart.");
      }
      if (kind === "interest" && !band) blocks.push("Velg band for å svare på interesse.");
      rows.push({ o, kind, blocks });
    }
  }
  return page(
    V.wizardPage(view(c), {
      f,
      bandId,
      bands: await bandList(c.db),
      rows,
      left: Math.max(0, a.dailyLimit - (await sentToday(c.db))),
      searched,
    }),
  );
}

async function wizardDraft(c: Ctx): Promise<Response> {
  const q = c.url.searchParams;
  const bandId = q.get("band_id") ?? "";
  let ids = q
    .getAll("id")
    .filter((x) => /^\d+$/.test(x))
    .map(Number);
  let pos = 1;
  let total = ids.length;
  if (!ids.length) {
    const w = wizardFrom((k) => q.get(k));
    if (!w) return go("/utsendelse", { err: "Velg minst én arrangør." });
    ids = w.ids;
    pos = w.pos;
    total = w.total;
  }
  while (ids.length) {
    const id = ids.shift() as number;
    const o = await getOrg(c.db, id);
    if (!o) {
      pos++;
      continue;
    }
    return composeView(c, o, {
      kind: suggestKind(o) ?? "permission",
      lang: o.language || DEFAULT_LANG_BY_COUNTRY[o.country] || "en",
      bandId,
      grunn: "",
      queueId: 0,
      wizard: { ids, pos, total },
    });
  }
  return go("/utsendelse", { msg: "Ferdig med utvalget." });
}

// ---------- 6. historikk per arrangør ----------

async function orgDetail(c: Ctx, oid: number): Promise<Response> {
  const o = await getOrg(c.db, oid);
  if (!o) return page(V.messagePage(view(c), "Fant ikke arrangøren"), 404);
  const outreach = await c.db.all<Outreach>(
    "SELECT x.*, b.name AS band_name FROM outreach x LEFT JOIN bands b ON b.id = x.band_id " +
      "WHERE x.organizer_id = ? ORDER BY x.sent_at DESC, x.id DESC",
    [oid],
  );
  const events = await c.db.all<EventRow>(
    "SELECT * FROM events WHERE organizer_id = ? ORDER BY at DESC, id DESC",
    [oid],
  );
  const history: V.HistoryItem[] = [
    ...events.map((e) => ({ at: e.at, event: e })),
    ...outreach.map((x) => ({ at: x.sent_at, mail: x })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const suppressed = Boolean(
    o.email &&
    (await c.db.one("SELECT 1 AS x FROM suppressions WHERE email = ?", [o.email.toLowerCase()])),
  );
  const defaultLang = o.language || DEFAULT_LANG_BY_COUNTRY[o.country] || "en";
  return page(
    V.organizerPage(
      view(c),
      o,
      history,
      await bandList(c.db),
      suppressed,
      suggestKind(o),
      defaultLang,
    ),
  );
}

// ---------- 4. maler ----------

async function templateEdit(
  c: Ctx,
  kind: Kind,
  lang: Lang,
  status = 200,
  unsaved?: { subject: string; body: string; err: string },
): Promise<Response> {
  const a = await getAppSettings(c.db, c.s);
  const saved = await getTemplate(c.db, kind, lang);
  const tpl = unsaved ? { subject: unsaved.subject, body: unsaved.body } : saved.tpl;
  const q = c.url.searchParams;
  const orgs = await c.db.all<Pick<Organizer, "id" | "name">>(
    "SELECT id, name FROM organizers ORDER BY name",
  );
  const bands = await bandList(c.db);
  const orgId = Number(q.get("org") ?? 0);
  const sample =
    (orgId ? await getOrg(c.db, orgId) : null) ??
    (await c.db.one<Organizer>("SELECT * FROM organizers WHERE language = ? ORDER BY id LIMIT 1", [
      lang,
    ])) ??
    (await c.db.one<Organizer>("SELECT * FROM organizers ORDER BY id LIMIT 1"));
  const bandParam = q.get("band");
  const band =
    bandParam !== null
      ? await getBand(c.db, bandParam)
      : await c.db.one<Band>("SELECT * FROM bands ORDER BY id LIMIT 1");
  const draft = render(
    tpl,
    fieldsFor(lang, sample ?? { name: "Eksempel-festival", city: "Kraków" }, band, {
      lastDate: "01.03.2027",
      previousSubject: (await getTemplate(c.db, "permission", lang)).tpl.subject,
      signature: a.signature,
    }),
  );
  const problems = checkText(draft.subject, draft.body, lang).filter(
    (p) => kind === "interest" || !p.startsWith("Fyll ut"),
  );
  if (kind === "permission" && band?.name && draft.body.includes(band.name)) {
    problems.push("Tillatelsesforespørselen skal ikke nevne bandet.");
  }
  if (kind === "permission" && /https?:\/\//.test(draft.body))
    problems.push("Tillatelsesforespørselen skal ikke ha lenker.");
  return page(
    V.templateEditPage(view(c, unsaved ? { err: unsaved.err } : {}), {
      kind,
      lang,
      tpl,
      custom: saved.custom,
      preview: { subject: draft.subject, body: draft.body, words: wordCount(draft.body), problems },
      sampleOrg: sample ? { id: sample.id, name: sample.name } : null,
      sampleBand: band ? { id: band.id, name: band.name } : null,
      orgs,
      bands,
    }),
    status,
  );
}

// ---------- ruting ----------

type Handler = (c: Ctx, m: RegExpExecArray) => Promise<Response>;
interface Route {
  method: "GET" | "POST";
  re: RegExp;
  public?: boolean;
  h: Handler;
}
const idOf = (m: RegExpExecArray): number => Number(m[1] ?? 0);
const OUTREACH_SELECT =
  "SELECT x.*, o.name AS org_name, b.name AS band_name FROM outreach x " +
  "LEFT JOIN organizers o ON o.id = x.organizer_id LEFT JOIN bands b ON b.id = x.band_id ";

const routes: Route[] = [
  { method: "GET", re: /^\/login$/, public: true, h: (c) => loginForm(c) },
  { method: "POST", re: /^\/login$/, public: true, h: (c) => login(c) },
  {
    method: "POST",
    re: /^\/logout$/,
    h: async (c) => {
      await formWithCsrf(c);
      return go("/login", { msg: "Du er logget ut." }, [cookie(SESSION_COOKIE, "", c.s, 0)]);
    },
  },
  { method: "GET", re: /^$/, h: (c) => overview(c) },

  // 2. Arrangører
  {
    method: "GET",
    re: /^\/arrangorer$/,
    h: async (c) => {
      const { where, params, f, query } = filters(c.url);
      const rows = await c.db.all<Organizer>(
        `SELECT * FROM organizers${where} ORDER BY country, name`,
        params,
      );
      return page(V.organizersPage(view(c), rows, f, query));
    },
  },
  {
    method: "GET",
    re: /^\/arrangorer\.csv$/,
    h: async (c) => {
      const { where, params } = filters(c.url);
      const rows = await c.db.all<Organizer>(
        `SELECT * FROM organizers${where} ORDER BY country, name`,
        params,
      );
      const lines = [CSV_FIELDS.join(";")];
      for (const r of rows) {
        const rec = r as unknown as Record<string, unknown>;
        lines.push(
          CSV_FIELDS.map((k) =>
            csvCell(String((k === "booking_email" ? r.email : rec[k]) ?? ""), ";"),
          ).join(";"),
        );
      }
      return respond("\uFEFF" + lines.join("\r\n") + "\r\n", 200, "text/csv; charset=utf-8", {
        "Content-Disposition": `attachment; filename="arrangorer-${today()}.csv"`,
      });
    },
  },
  {
    method: "GET",
    re: /^\/kontakter$/,
    h: async (c) => {
      const all = c.url.searchParams.get("alle") === "1";
      const rows = await c.db.all<Organizer>(
        `SELECT * FROM organizers${all ? "" : " WHERE in_list = '1'"} ORDER BY in_list = '', country, name`,
      );
      return page(V.contactsPage(view(c), rows, all));
    },
  },
  { method: "GET", re: /^\/arrangorer\/import$/, h: async (c) => page(V.importPage(view(c))) },
  {
    method: "POST",
    re: /^\/arrangorer\/import$/,
    h: async (c) => {
      const form = await formWithCsrf(c);
      let text = form.get("text");
      const file = form.file("file");
      if (file && file.size > 0) text = await file.text();
      const { added, skipped, errors } = await importRows(c.db, text);
      let msg = `Importert ${added}, hoppet over ${skipped} (finnes fra før).`;
      if (errors.length) msg += " Feil: " + errors.slice(0, 5).join("; ");
      return go("/arrangorer", { msg });
    },
  },
  {
    method: "GET",
    re: /^\/arrangorer\/ny$/,
    h: async (c) =>
      page(
        V.organizerFormPage(
          view(c),
          { country: "PL", type: "festival", language: "pl", status: "ny" },
          true,
        ),
      ),
  },
  {
    method: "POST",
    re: /^\/arrangorer\/ny$/,
    h: async (c) => {
      const form = await formWithCsrf(c);
      const o = orgFromForm((k) => form.get(k));
      if (!o.name) return page(V.organizerFormPage(view(c), o, true, "Navn må fylles ut."), 400);
      const id = await insertOrg(c.db, o);
      await addEvent(c.db, id, "Lagt inn i registeret.");
      return go(`/arrangorer/${id}`, { msg: "Arrangør lagt til." });
    },
  },
  { method: "GET", re: /^\/arrangorer\/(\d+)$/, h: (c, m) => orgDetail(c, idOf(m)) },
  {
    method: "GET",
    re: /^\/arrangorer\/(\d+)\/rediger$/,
    h: async (c, m) => {
      const o = await getOrg(c.db, idOf(m));
      return o
        ? page(V.organizerFormPage(view(c), o, false))
        : go("/arrangorer", { err: "Fant ikke arrangøren." });
    },
  },
  {
    method: "POST",
    re: /^\/arrangorer\/(\d+)\/rediger$/,
    h: async (c, m) => {
      const id = idOf(m);
      const form = await formWithCsrf(c);
      const old = await getOrg(c.db, id);
      if (!old) return go("/arrangorer", { err: "Fant ikke arrangøren." });
      const o = orgFromForm((k) => form.get(k));
      if (!o.name)
        return page(V.organizerFormPage(view(c), { ...o, id }, false, "Navn må fylles ut."), 400);
      await c.db.run(
        `UPDATE organizers SET ${ORG_FIELDS.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
        [...ORG_FIELDS.map((k) => o[k]), now(), id],
      );
      if (o.status !== old.status) {
        await statusSideEffects(c.db, id, o.status, o.email);
        await addEvent(
          c.db,
          id,
          `Status endret: «${STATUSES[old.status] ?? old.status}» → «${STATUSES[o.status] ?? o.status}».`,
          "status",
        );
      }
      await addEvent(c.db, id, "Opplysninger redigert.");
      return go(`/arrangorer/${id}`, { msg: "Lagret." });
    },
  },
  {
    method: "POST",
    re: /^\/arrangorer\/(\d+)\/slett$/,
    h: async (c, m) => {
      const id = idOf(m);
      await formWithCsrf(c);
      await c.db.run("DELETE FROM events WHERE organizer_id = ?", [id]);
      await c.db.run("DELETE FROM outreach WHERE organizer_id = ? AND status = 'queued'", [id]);
      await c.db.run("DELETE FROM organizers WHERE id = ?", [id]);
      return go("/arrangorer", {
        msg: "Arrangøren er slettet. Sendelogg og avmeldinger er beholdt.",
      });
    },
  },
  {
    method: "POST",
    re: /^\/arrangorer\/(\d+)\/status$/,
    h: async (c, m) => {
      const id = idOf(m);
      const form = await formWithCsrf(c);
      const o = await getOrg(c.db, id);
      const st = form.get("status");
      if (!o || !has(STATUSES, st)) return go(`/arrangorer/${id}`, { err: "Ugyldig status." });
      await c.db.run("UPDATE organizers SET status = ?, updated_at = ? WHERE id = ?", [
        st,
        now(),
        id,
      ]);
      await statusSideEffects(c.db, id, st, o.email);
      await addEvent(
        c.db,
        id,
        `Status endret: «${STATUSES[o.status] ?? o.status}» → «${STATUSES[st] ?? st}».`,
        "status",
      );
      return go(`/arrangorer/${id}`, { msg: "Status oppdatert." });
    },
  },
  {
    method: "POST",
    re: /^\/arrangorer\/(\d+)\/svar$/,
    h: async (c, m) => {
      const id = idOf(m);
      const form = await formWithCsrf(c);
      const o = await getOrg(c.db, id);
      const reply = form.get("reply");
      const text = form.get("text").trim();
      if (!o || !has(REPLIES, reply)) return go(`/arrangorer/${id}`, { err: "Ugyldig svar." });
      const last = await c.db.one<{ id: number }>(
        `SELECT id FROM outreach WHERE organizer_id = ? AND status IN ${COUNTED} ORDER BY sent_at DESC, id DESC LIMIT 1`,
        [id],
      );
      if (last)
        await c.db.run("UPDATE outreach SET reply = ? WHERE id = ?", [
          reply === "avmeld" ? "nei" : reply,
          last.id,
        ]);
      const status =
        ({ interessert: "interessert", nei: "nei", avmeld: "avmeldt" } as Record<string, string>)[
          reply
        ] ?? o.status;
      await c.db.run(
        "UPDATE organizers SET status = ?, next_followup = '', updated_at = ? WHERE id = ?",
        [status, now(), id],
      );
      await statusSideEffects(c.db, id, status, o.email);
      await addEvent(c.db, id, `${REPLIES[reply]}${text ? `\n${text}` : ""}`, "svar");
      if (status !== o.status) {
        await addEvent(
          c.db,
          id,
          `Status endret: «${STATUSES[o.status] ?? o.status}» → «${STATUSES[status] ?? status}».`,
          "status",
        );
      }
      return go(`/arrangorer/${id}`, { msg: `Svar registrert: ${REPLIES[reply]}.` });
    },
  },
  {
    method: "POST",
    re: /^\/arrangorer\/(\d+)\/notat$/,
    h: async (c, m) => {
      const id = idOf(m);
      const form = await formWithCsrf(c);
      const text = form.get("text").trim();
      if (text) await addEvent(c.db, id, text, "kommentar");
      return go(`/arrangorer/${id}`, { msg: text ? "Kommentar lagt til." : "" });
    },
  },
  { method: "GET", re: /^\/arrangorer\/(\d+)\/henvendelse$/, h: (c, m) => preview(c, idOf(m)) },
  {
    method: "POST",
    re: /^\/arrangorer\/(\d+)\/henvendelse$/,
    h: (c, m) => sendOutreach(c, idOf(m)),
  },

  // 5. Ny utsendelse
  { method: "GET", re: /^\/utsendelse$/, h: (c) => wizard(c) },
  { method: "GET", re: /^\/utsendelse\/utkast$/, h: (c) => wizardDraft(c) },

  // Utsendelser og kø
  {
    method: "GET",
    re: /^\/utsendelser$/,
    h: async (c) =>
      page(
        V.outboxPage(
          view(c),
          await c.db.all<Outreach>(
            OUTREACH_SELECT + "WHERE x.status = 'queued' ORDER BY x.scheduled_for, x.id",
          ),
          await c.db.all<Outreach>(
            OUTREACH_SELECT +
              "WHERE x.status != 'queued' ORDER BY x.sent_at DESC, x.id DESC LIMIT 200",
          ),
          today(),
        ),
      ),
  },
  {
    method: "GET",
    re: /^\/utsendelser\/(\d+)$/,
    h: async (c, m) => {
      const x = await c.db.one<Outreach>(OUTREACH_SELECT + "WHERE x.id = ?", [idOf(m)]);
      return x
        ? page(V.outboxItemPage(view(c), x))
        : go("/utsendelser", { err: "Fant ikke e-posten." });
    },
  },
  {
    method: "POST",
    re: /^\/utsendelser\/(\d+)\/fjern$/,
    h: async (c, m) => {
      await formWithCsrf(c);
      const x = await c.db.one<Outreach>(
        "SELECT * FROM outreach WHERE id = ? AND status = 'queued'",
        [idOf(m)],
      );
      if (x) {
        await c.db.run("DELETE FROM outreach WHERE id = ?", [x.id]);
        await addEvent(
          c.db,
          x.organizer_id,
          `${isKind(x.kind) ? KIND_SHORT[x.kind] : x.kind} fjernet fra køen.`,
        );
      }
      return go("/utsendelser", { msg: "Fjernet fra køen." });
    },
  },

  // 3. Band
  {
    method: "GET",
    re: /^\/band$/,
    h: async (c) =>
      page(V.bandsPage(view(c), await c.db.all<Band>("SELECT * FROM bands ORDER BY name"))),
  },
  { method: "GET", re: /^\/band\/ny$/, h: async (c) => page(V.bandFormPage(view(c), {}, true)) },
  {
    method: "POST",
    re: /^\/band\/ny$/,
    h: async (c) => {
      const b = bandFromForm(await formWithCsrf(c));
      if (!b.name) return page(V.bandFormPage(view(c), b, true, "Navn må fylles ut."), 400);
      await c.db.run(
        "INSERT INTO bands (name, genre, hometown, bio, page_url, epk_url, youtube_urls, periods, image_url, created_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          b.name,
          b.genre,
          b.hometown,
          b.bio,
          b.page_url,
          b.epk_url,
          b.youtube_urls,
          b.periods,
          b.image_url,
          now(),
        ],
      );
      return go("/band", { msg: "Band lagt til." });
    },
  },
  {
    method: "GET",
    re: /^\/band\/(\d+)\/rediger$/,
    h: async (c, m) => {
      const b = await getBand(c.db, idOf(m));
      return b
        ? page(V.bandFormPage(view(c), b, false))
        : go("/band", { err: "Fant ikke bandet." });
    },
  },
  {
    method: "POST",
    re: /^\/band\/(\d+)\/rediger$/,
    h: async (c, m) => {
      const id = idOf(m);
      const b = bandFromForm(await formWithCsrf(c));
      if (!b.name)
        return page(V.bandFormPage(view(c), { ...b, id }, false, "Navn må fylles ut."), 400);
      await c.db.run(
        "UPDATE bands SET name = ?, genre = ?, hometown = ?, bio = ?, page_url = ?, epk_url = ?, youtube_urls = ?, " +
          "periods = ?, image_url = ? WHERE id = ?",
        [
          b.name,
          b.genre,
          b.hometown,
          b.bio,
          b.page_url,
          b.epk_url,
          b.youtube_urls,
          b.periods,
          b.image_url,
          id,
        ],
      );
      return go("/band", { msg: "Lagret." });
    },
  },
  {
    method: "POST",
    re: /^\/band\/(\d+)\/slett$/,
    h: async (c, m) => {
      await formWithCsrf(c);
      await c.db.run("DELETE FROM bands WHERE id = ?", [idOf(m)]);
      return go("/band", { msg: "Bandet er slettet." });
    },
  },

  // 4. Maler
  {
    method: "GET",
    re: /^\/maler$/,
    h: async (c) => {
      const rows = await c.db.all<{ kind: string; lang: string }>(
        "SELECT kind, lang FROM templates",
      );
      return page(V.templatesPage(view(c), new Set(rows.map((r) => `${r.kind}/${r.lang}`))));
    },
  },
  {
    method: "GET",
    re: /^\/maler\/(\w+)\/(\w+)$/,
    h: async (c, m) => {
      const kind = m[1];
      const lang = m[2];
      if (!isKind(kind) || !isLang(lang)) return go("/maler", { err: "Ukjent mal." });
      return templateEdit(c, kind, lang);
    },
  },
  {
    method: "POST",
    re: /^\/maler\/(\w+)\/(\w+)$/,
    h: async (c, m) => {
      const kind = m[1];
      const lang = m[2];
      if (!isKind(kind) || !isLang(lang)) return go("/maler", { err: "Ukjent mal." });
      const form = await formWithCsrf(c);
      if (form.get("action") === "reset") {
        await resetTemplate(c.db, kind, lang);
        return go(`/maler/${kind}/${lang}`, { msg: "Malen er tilbakestilt til standard." });
      }
      const tpl = {
        subject: form.get("subject").trim(),
        body: form.get("body").replace(/\r\n/g, "\n").trim(),
      };
      if (!tpl.subject || !tpl.body) {
        return templateEdit(c, kind, lang, 400, { ...tpl, err: "Emne og tekst må fylles ut." });
      }
      if (!tpl.body.includes("{avmelding}")) {
        return templateEdit(c, kind, lang, 400, {
          ...tpl,
          err: "Malen må inneholde {avmelding} (avmeldingslinjen).",
        });
      }
      await saveTemplate(c.db, kind, lang, tpl);
      return go(`/maler/${kind}/${lang}`, { msg: "Malen er lagret." });
    },
  },

  // 6c. Henvendelser fra arrangører (skjemaet på /join)
  {
    method: "GET",
    re: /^\/henvendelser$/,
    h: async (c) =>
      page(
        leadsPage(
          view(c),
          await c.db.all<Lead>(
            "SELECT * FROM organizer_leads ORDER BY CASE status WHEN 'ny' THEN 0 WHEN 'dialog' THEN 1 WHEN 'kontaktet' THEN 2 ELSE 3 END, created_at DESC",
          ),
        ),
      ),
  },
  {
    method: "GET",
    re: /^\/henvendelser\/(\d+)$/,
    h: async (c, m) => {
      const l = await c.db.one<Lead>("SELECT * FROM organizer_leads WHERE id = ?", [Number(m[1])]);
      if (!l) return go("/henvendelser", { err: "Fant ikke henvendelsen." });
      const existing = l.organizer_id
        ? null
        : await c.db.one<{ id: number }>(
            "SELECT id FROM organizers WHERE lower(email) = ? OR lower(alt_email) = ? ORDER BY id LIMIT 1",
            [l.email, l.email],
          );
      return page(leadPage(view(c), l, existing?.id ?? null));
    },
  },
  {
    method: "POST",
    re: /^\/henvendelser\/(\d+)\/registrer$/,
    h: async (c, m) => {
      await formWithCsrf(c);
      const id = Number(m[1]);
      const l = await c.db.one<Lead>("SELECT * FROM organizer_leads WHERE id = ?", [id]);
      if (!l) return go("/henvendelser", { err: "Fant ikke henvendelsen." });
      if (l.organizer_id) return go(`/arrangorer/${l.organizer_id}`);
      const isFb = /(^|\.)facebook\.com$/i.test(safeHost(l.web));
      const o = Object.fromEntries(ORG_FIELDS.map((k) => [k, ""])) as Record<OrgField, string>;
      Object.assign(o, {
        country: l.country,
        type: l.type === "club" ? "club" : "festival",
        name: l.org_name,
        city: l.city,
        website: isFb ? "" : l.web,
        facebook: isFb ? l.web : "",
        email: l.email,
        contact_person: l.contact_name,
        language: l.lang,
        status: "interessert",
        notes: l.message
          ? `Fra skjemaet på nettsiden: ${l.message}`
          : "Tok kontakt via skjemaet på nettsiden.",
      });
      const oid = await insertOrg(c.db, o);
      await addEvent(
        c.db,
        oid,
        `Tok selv kontakt via arrangørskjemaet på nettsiden (${l.created_at.slice(0, 10)}).`,
        "svar",
      );
      await c.db.run("UPDATE organizer_leads SET organizer_id = ?, updated_at = ? WHERE id = ?", [
        oid,
        now(),
        id,
      ]);
      return go(`/arrangorer/${oid}`, { msg: `${l.org_name} er lagt i arrangørregisteret.` });
    },
  },
  {
    method: "POST",
    re: /^\/henvendelser\/(\d+)\/koble$/,
    h: async (c, m) => {
      const form = await formWithCsrf(c);
      const id = Number(m[1]);
      const oid = Number(form.get("organizer_id"));
      const org = await c.db.one<{ id: number }>("SELECT id FROM organizers WHERE id = ?", [oid]);
      if (!org) return go(`/henvendelser/${id}`, { err: "Fant ikke arrangøren." });
      await c.db.run("UPDATE organizer_leads SET organizer_id = ?, updated_at = ? WHERE id = ?", [
        oid,
        now(),
        id,
      ]);
      await addEvent(c.db, oid, "Tok selv kontakt via arrangørskjemaet på nettsiden.", "svar");
      return go(`/henvendelser/${id}`, { msg: "Koblet til arrangøren." });
    },
  },
  {
    method: "POST",
    re: /^\/henvendelser\/(\d+)\/status$/,
    h: async (c, m) => {
      const form = await formWithCsrf(c);
      const id = Number(m[1]);
      const status = has(LEAD_STATUS, form.get("status")) ? form.get("status") : "ny";
      await c.db.run(
        "UPDATE organizer_leads SET status = ?, notes = ?, updated_at = ? WHERE id = ?",
        [status, form.get("notes").replace(/\r\n/g, "\n").trim(), now(), id],
      );
      return go(`/henvendelser/${id}`, { msg: "Lagret." });
    },
  },
  {
    method: "POST",
    re: /^\/henvendelser\/(\d+)\/slett$/,
    h: async (c, m) => {
      const form = await formWithCsrf(c);
      const id = Number(m[1]);
      if (!form.get("confirm"))
        return go(`/henvendelser/${id}`, { err: "Kryss av for å bekrefte." });
      await c.db.run("DELETE FROM organizer_leads WHERE id = ?", [id]);
      return go("/henvendelser", { msg: "Henvendelsen er slettet." });
    },
  },

  // 6b. Innsendinger fra bandskjemaet
  {
    method: "GET",
    re: /^\/innsendinger$/,
    h: async (c) =>
      page(
        submissionsPage(
          view(c),
          await c.db.all<Submission>(
            "SELECT * FROM submissions ORDER BY CASE status WHEN 'ny' THEN 0 WHEN 'under_arbeid' THEN 1 ELSE 2 END, created_at DESC",
          ),
        ),
      ),
  },
  {
    method: "GET",
    re: /^\/innsendinger\/(\d+)$/,
    h: async (c, m) => {
      const d = await loadSubmission(c, Number(m[1]));
      if (!d) return go("/innsendinger", { err: "Fant ikke innsendingen." });
      const a = await getAppSettings(c.db, c.s);
      const p = d.profile ?? defaultProfile(d.s, d.uploadId);
      return page(
        submissionPage(view(c), {
          s: d.s,
          p,
          saved: Boolean(d.profile),
          uploadId: d.uploadId,
          approval: approvalMail(d.s, p, a.mailFromName, c.url.origin),
          siteOrigin: c.url.origin,
        }),
      );
    },
  },
  {
    method: "GET",
    re: /^\/innsendinger\/(\d+)\/bilde$/,
    h: async (c, m) => {
      const img = await c.db.one<{ mime: string; data: string }>(
        "SELECT mime, data FROM submission_images WHERE submission_id = ? ORDER BY id LIMIT 1",
        [Number(m[1])],
      );
      if (!img) return respond("Fant ikke bildet.", 404, "text/plain; charset=utf-8");
      const h = new Headers({ ...SECURITY_HEADERS, "Content-Type": img.mime });
      return new Response(b64d(img.data) as Uint8Array<ArrayBuffer>, { headers: h });
    },
  },
  {
    method: "POST",
    re: /^\/innsendinger\/(\d+)\/profil$/,
    h: async (c, m) => {
      const form = await formWithCsrf(c);
      const id = Number(m[1]);
      const d = await loadSubmission(c, id);
      if (!d) return go("/innsendinger", { err: "Fant ikke innsendingen." });
      const base = d.profile ?? defaultProfile(d.s, d.uploadId);
      const { p, errors } = profileFromForm(form, base, d.uploadId);
      if (p.slug && !(await slugFree(c.db, p.slug, id))) {
        errors.push(`Adressen /bands/${p.slug} er allerede i bruk. Velg en annen.`);
      }
      if (errors.length) return go(`/innsendinger/${id}`, { err: errors.join(" ") });
      const cols = [
        "slug",
        "name",
        "hometown",
        "genres",
        "venues",
        "members_count",
        "member_roles",
        "short_bio",
        "long_bio",
        "quotes",
        "videos",
        "image_id",
        "photo_url",
        "photo_credit",
        "compact_setup",
        "stage_needs",
        "set_length",
        "tech_rider_url",
        "contact_email",
        "website",
        "approved",
      ] as const satisfies readonly (keyof Profile)[];
      const vals = cols.map((k) => p[k] as Param);
      if (d.profile) {
        await c.db.run(
          `UPDATE band_profiles SET ${cols.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE submission_id = ?`,
          [...vals, now(), id],
        );
      } else {
        await c.db.run(
          `INSERT INTO band_profiles (submission_id, ${cols.join(", ")}, updated_at) VALUES (?, ${cols.map(() => "?").join(", ")}, ?)`,
          [id, ...vals, now()],
        );
      }
      // Tar bandet tilbake godkjenningen, tas profilen ned til den er godkjent igjen.
      let msg = "Profilen er lagret.";
      if (d.profile?.published && !p.approved) {
        await c.db.run("UPDATE band_profiles SET published = 0 WHERE submission_id = ?", [id]);
        await c.db.run(
          "UPDATE submissions SET status = 'under_arbeid', updated_at = ? WHERE id = ?",
          [now(), id],
        );
        msg = "Lagret. Profilen er tatt ned fra nettsiden fordi godkjenningen er fjernet.";
      } else if (d.s.status === "ny") {
        await c.db.run(
          "UPDATE submissions SET status = 'under_arbeid', updated_at = ? WHERE id = ?",
          [now(), id],
        );
      }
      return go(`/innsendinger/${id}`, { msg });
    },
  },
  {
    method: "POST",
    re: /^\/innsendinger\/(\d+)\/publiser$/,
    h: async (c, m) => {
      await formWithCsrf(c);
      const id = Number(m[1]);
      const d = await loadSubmission(c, id);
      if (!d?.profile)
        return go(`/innsendinger/${id}`, { err: "Lagre profilen før du publiserer." });
      const missing = missingForPublish(d.profile);
      if (missing.length)
        return go(`/innsendinger/${id}`, { err: `Mangler: ${missing.join(", ")}.` });
      if (!(await slugFree(c.db, d.profile.slug, id))) {
        return go(`/innsendinger/${id}`, { err: "Adressen er i bruk av et annet band." });
      }
      await c.db.run(
        "UPDATE band_profiles SET published = 1, published_at = ?, updated_at = ? WHERE submission_id = ?",
        [now(), now(), id],
      );
      await c.db.run("UPDATE submissions SET status = 'publisert', updated_at = ? WHERE id = ?", [
        now(),
        id,
      ]);
      return go(`/innsendinger/${id}`, { msg: `${d.profile.name} er publisert.` });
    },
  },
  {
    method: "POST",
    re: /^\/innsendinger\/(\d+)\/avpubliser$/,
    h: async (c, m) => {
      await formWithCsrf(c);
      const id = Number(m[1]);
      await c.db.run(
        "UPDATE band_profiles SET published = 0, updated_at = ? WHERE submission_id = ?",
        [now(), id],
      );
      await c.db.run(
        "UPDATE submissions SET status = 'under_arbeid', updated_at = ? WHERE id = ?",
        [now(), id],
      );
      return go(`/innsendinger/${id}`, { msg: "Profilen er tatt ned fra nettsiden." });
    },
  },
  {
    method: "POST",
    re: /^\/innsendinger\/(\d+)\/status$/,
    h: async (c, m) => {
      const form = await formWithCsrf(c);
      const id = Number(m[1]);
      const d = await loadSubmission(c, id);
      if (!d) return go("/innsendinger", { err: "Fant ikke innsendingen." });
      let status = form.get("status");
      if (!has(SUBMISSION_STATUS, status)) status = d.s.status;
      if (status === "publisert" && !d.profile?.published) status = d.s.status;
      if (status !== "publisert" && d.profile?.published) {
        await c.db.run("UPDATE band_profiles SET published = 0 WHERE submission_id = ?", [id]);
      }
      await c.db.run("UPDATE submissions SET status = ?, notes = ?, updated_at = ? WHERE id = ?", [
        status,
        form.get("notes").replace(/\r\n/g, "\n").trim(),
        now(),
        id,
      ]);
      return go(`/innsendinger/${id}`, { msg: "Lagret." });
    },
  },
  {
    method: "POST",
    re: /^\/innsendinger\/(\d+)\/slett$/,
    h: async (c, m) => {
      const form = await formWithCsrf(c);
      const id = Number(m[1]);
      if (!form.get("confirm"))
        return go(`/innsendinger/${id}`, { err: "Kryss av for å bekrefte." });
      await c.db.run("DELETE FROM band_profiles WHERE submission_id = ?", [id]);
      await c.db.run("DELETE FROM submission_images WHERE submission_id = ?", [id]);
      await c.db.run("DELETE FROM submissions WHERE id = ?", [id]);
      return go("/innsendinger", { msg: "Innsendingen er slettet." });
    },
  },

  // 7. Innstillinger
  {
    method: "GET",
    re: /^\/innstillinger$/,
    h: async (c) =>
      page(
        V.settingsPage(view(c), await getAppSettings(c.db, c.s), {
          provider: c.s.provider,
          hasResend: Boolean(c.s.resendApiKey),
          hasSmtp: Boolean(c.s.smtpPassword),
        }),
      ),
  },
  {
    method: "POST",
    re: /^\/innstillinger$/,
    h: async (c) => {
      const form = await formWithCsrf(c);
      const from = form.get("mail_from").trim().toLowerCase();
      const name = form.get("mail_from_name").trim();
      const limit = Number(form.get("daily_limit"));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from))
        return go("/innstillinger", { err: "Ugyldig avsenderadresse." });
      if (!name) return go("/innstillinger", { err: "Avsendernavn må fylles ut." });
      const notify = form.get("notify_email").trim().toLowerCase();
      if (notify && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notify))
        return go("/innstillinger", { err: "Ugyldig adresse for varsel." });
      if (!Number.isInteger(limit) || limit < 1 || limit > DAILY_LIMIT) {
        return go("/innstillinger", { err: `Dagskvoten må være mellom 1 og ${DAILY_LIMIT}.` });
      }
      await saveSetting(c.db, "mail_from", from);
      await saveSetting(c.db, "mail_from_name", name);
      await saveSetting(c.db, "signature", form.get("signature").replace(/\r\n/g, "\n").trim());
      await saveSetting(c.db, "daily_limit", String(limit));
      await saveSetting(c.db, "notify_email", notify);
      return go("/innstillinger", { msg: "Innstillingene er lagret." });
    },
  },
];

function safeHost(u: string): string {
  try {
    return new URL(u).hostname;
  } catch {
    return "";
  }
}

async function loadSubmission(
  c: Ctx,
  id: number,
): Promise<{ s: Submission; profile: Profile | null; uploadId: number | null } | null> {
  const s = await c.db.one<Submission>("SELECT * FROM submissions WHERE id = ?", [id]);
  if (!s) return null;
  const profile = await c.db.one<Profile>("SELECT * FROM band_profiles WHERE submission_id = ?", [
    id,
  ]);
  const img = await c.db.one<{ id: number }>(
    "SELECT id FROM submission_images WHERE submission_id = ? ORDER BY id LIMIT 1",
    [id],
  );
  return { s, profile, uploadId: img?.id ?? null };
}

const BLANK_VIEW = (path: string): V.View => ({
  user: null,
  csrf: "",
  provider: "copy",
  path,
  msg: "",
  err: "",
});

export async function handleAdmin(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  let sub = url.pathname.slice(A.length);
  if (sub === "/") sub = "";
  if (sub.length > 1 && sub.endsWith("/")) return go(sub.slice(0, -1));

  // Statiske filer trenger verken database eller innlogging.
  if (request.method === "GET" && sub === "/style.css") {
    return respond(STYLE, 200, "text/css; charset=utf-8", {
      "Cache-Control": "public, max-age=3600",
    });
  }
  if (request.method === "GET" && sub === "/admin.js") {
    return respond(CLIENT_JS, 200, "text/javascript; charset=utf-8", {
      "Cache-Control": "public, max-age=3600",
    });
  }

  let route: Route | undefined;
  let match: RegExpExecArray | null = null;
  for (const r of routes) {
    const m = r.re.exec(sub);
    if (m && r.method === request.method) {
      route = r;
      match = m;
      break;
    }
  }
  if (!route || !match) {
    const known = routes.some((r) => r.re.test(sub));
    return known
      ? respond("Metoden er ikke tillatt.", 405, "text/plain; charset=utf-8")
      : page(V.messagePage(BLANK_VIEW(url.pathname), "Fant ikke siden"), 404);
  }

  const s = loadSettings(env);
  const d1 = env["DB"] as D1Like | undefined;
  if (!d1 || typeof d1.prepare !== "function") {
    return page(
      V.messagePage(
        BLANK_VIEW(url.pathname),
        "Databasen er ikke koblet til",
        "D1-bindingen «DB» mangler. Se README (Admin-panel) for hvordan databasen kobles til.",
      ),
      503,
    );
  }
  const db = new Db(d1);
  try {
    await ensureSchema(db);
    const cookies = parseCookies(request.headers.get("cookie"));
    const c: Ctx = {
      req: request,
      url,
      path: url.pathname.replace(/\/$/, "") || A,
      db,
      s,
      user: null,
      csrf: "",
      cookies,
    };
    const sess = await unsign(cookies[SESSION_COOKIE], s.sessionSecret);
    if (sess && s.adminEmail && sess["e"] === s.adminEmail) {
      c.user = s.adminEmail;
      c.csrf = String(sess["c"] ?? "");
    }
    if (!route.public && !c.user) throw new LoginRequired();
    return await route.h(c, match);
  } catch (e) {
    if (e instanceof LoginRequired) return go("/login");
    if (e instanceof CsrfError) {
      return respond(
        "Ugyldig skjema (CSRF). Gå tilbake, last siden på nytt og prøv igjen.",
        403,
        "text/plain; charset=utf-8",
      );
    }
    console.error("[admin]", e);
    return page(
      V.messagePage(BLANK_VIEW(url.pathname), "Noe gikk galt", "Prøv igjen. Feilen er logget."),
      500,
    );
  }
}
