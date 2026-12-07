// Testhjelpere for /admin: en D1-lik database over node:sqlite og en liten HTTP-klient med cookies.
import { DatabaseSync } from "node:sqlite";
import { handleAdmin } from "@/admin/app";
import type { D1Like, D1Statement, Param } from "@/admin/db";
import { hashPassword } from "@/admin/security";

export const EMAIL = "admin@example.com";
export const PASSWORD = "riktig-hest-batteri-stift";

class Stmt implements D1Statement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private params: Param[] = [],
  ) {}
  bind(...values: Param[]): D1Statement {
    return new Stmt(this.db, this.sql, values);
  }
  async all<T>(): Promise<{ results: T[] }> {
    return {
      results: this.db
        .prepare(this.sql)
        .all(...this.params)
        .map((r) => ({ ...r })) as T[],
    };
  }
  async first<T>(): Promise<T | null> {
    const r = this.db.prepare(this.sql).get(...this.params);
    return r ? ({ ...r } as T) : null;
  }
  async run(): Promise<{ meta: { last_row_id: number } }> {
    const info = this.db.prepare(this.sql).run(...this.params);
    return { meta: { last_row_id: Number(info.lastInsertRowid) } };
  }
  exec(): void {
    this.db.prepare(this.sql).run(...this.params);
  }
}

export class FakeD1 implements D1Like {
  readonly sqlite = new DatabaseSync(":memory:");
  prepare(sql: string): D1Statement {
    return new Stmt(this.sqlite, sql);
  }
  async batch(statements: D1Statement[]): Promise<unknown[]> {
    this.sqlite.exec("BEGIN");
    try {
      for (const s of statements) (s as Stmt).exec();
      this.sqlite.exec("COMMIT");
    } catch (e) {
      this.sqlite.exec("ROLLBACK");
      throw e;
    }
    return [];
  }
  /** Synkrone hjelpere for testene. */
  all<T = Record<string, unknown>>(sql: string, ...p: Param[]): T[] {
    return this.sqlite
      .prepare(sql)
      .all(...p)
      .map((r) => ({ ...r })) as T[];
  }
  one<T = Record<string, unknown>>(sql: string, ...p: Param[]): T | undefined {
    const r = this.sqlite.prepare(sql).get(...p);
    return r ? ({ ...r } as T) : undefined;
  }
  run(sql: string, ...p: Param[]): void {
    this.sqlite.prepare(sql).run(...p);
  }
}

let cachedHash = "";
export async function testHash(): Promise<string> {
  cachedHash ||= await hashPassword(PASSWORD, 1000);
  return cachedHash;
}

export async function makeEnv(
  extra: Record<string, unknown> = {},
): Promise<Record<string, unknown> & { DB: FakeD1 }> {
  return { DB: new FakeD1(), ADMIN_EMAIL: EMAIL, ADMIN_PASSWORD_HASH: await testHash(), ...extra };
}

export interface Res {
  status: number;
  location: string;
  /** HTML med whitespace slått sammen, så testene ikke avhenger av formatering. */
  text: string;
  raw: string;
  headers: Headers;
}

/** Slår sammen whitespace mellom tagger og attributter, men ikke inni <textarea>/<pre>. */
export function squash(h: string): string {
  return h
    .split(/(<(?:textarea|pre)\b[^>]*>[\s\S]*?<\/(?:textarea|pre)>)/)
    .map((part, i) =>
      i % 2
        ? part.replace(/^(<[^>]*>)/, (t) => t.replace(/\s+/g, " ").replace(/\s+(\/?>)/, "$1"))
        : part
            .replace(/\s+/g, " ")
            .replace(/>\s+</g, "><")
            .replace(/\s+(\/?>)/g, "$1")
            .replace(/(<[a-z]+)\s+/gi, "$1 ")
            .replace(/>\s+/g, ">")
            .replace(/\s+</g, "<"),
    )
    .join("");
}

export class Client {
  cookies = new Map<string, string>();
  constructor(
    public env: Record<string, unknown>,
    public ip = "203.0.113.7",
  ) {}

  async req(
    method: string,
    path: string,
    form?: Record<string, string | string[]> | FormData,
  ): Promise<Res> {
    const headers = new Headers({ "cf-connecting-ip": this.ip });
    if (this.cookies.size)
      headers.set("cookie", [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    let body: BodyInit | null = null;
    if (form instanceof FormData) body = form;
    else if (form) {
      const p = new URLSearchParams();
      for (const [k, v] of Object.entries(form))
        for (const x of Array.isArray(v) ? v : [v]) p.append(k, x);
      body = p;
    }
    const res = await handleAdmin(
      new Request(`https://nordshuffle.com${path}`, { method, headers, body }),
      this.env,
    );
    for (const c of res.headers.getSetCookie()) {
      const [pair = "", ...attrs] = c.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i);
      const maxAge = attrs.find((a) => a.trim().toLowerCase().startsWith("max-age="));
      if (maxAge && maxAge.trim().slice(8) === "0") this.cookies.delete(name);
      else this.cookies.set(name, pair.slice(i + 1));
    }
    const raw = await res.text();
    return {
      status: res.status,
      location: res.headers.get("location") ?? "",
      text: squash(raw),
      raw,
      headers: res.headers,
    };
  }
  get(path: string): Promise<Res> {
    return this.req("GET", path);
  }
  post(path: string, form: Record<string, string | string[]> | FormData): Promise<Res> {
    return this.req("POST", path, form);
  }
}

export function csrfOf(html: string): string {
  const m = /name="csrf" value="([^"]+)"/.exec(html);
  if (!m?.[1]) throw new Error("fant ikke CSRF-felt");
  return m[1];
}

export async function login(c: Client, email = EMAIL, password = PASSWORD): Promise<Res> {
  const page = await c.get("/admin/login");
  return c.post("/admin/login", { email, password, csrf: csrfOf(page.text) });
}

/** Logger inn og returnerer CSRF-token for skjemaer. */
export async function loggedIn(
  extra: Record<string, unknown> = {},
): Promise<{ c: Client; csrf: string; db: FakeD1 }> {
  const env = await makeEnv(extra);
  const c = new Client(env);
  const r = await login(c);
  if (r.status !== 303 || r.location !== "/admin")
    throw new Error(`innlogging feilet: ${r.status} ${r.location}`);
  return { c, csrf: csrfOf((await c.get("/admin")).text), db: env.DB };
}

export const unescape = (s: string): string =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

export function draftOf(html: string): { subject: string; body: string; template: string } {
  const subject = /name="subject" value="([^"]*)"/.exec(html)?.[1] ?? "";
  const body = (/name="body"[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1] ?? "").replace(/^\n/, "");
  const template = /name="template" value="([^"]*)"/.exec(html)?.[1] ?? "";
  return { subject: unescape(subject), body: unescape(body), template: unescape(template) };
}

export function org(
  db: FakeD1,
  name: string,
): { id: number; email: string; status: string; language: string } {
  const o = db.one<{ id: number; email: string; status: string; language: string }>(
    "SELECT * FROM organizers WHERE name = ?",
    name,
  );
  if (!o) throw new Error(`fant ikke ${name}`);
  return o;
}

export function addBand(db: FakeD1): number {
  db.run(
    "INSERT INTO bands (name, genre, hometown, bio, page_url, epk_url, youtube_urls, periods, image_url, created_at) VALUES " +
      "('Testband', 'blues', 'Kristiansand', '{\"en\":\"Raw blues.\"}', 'https://nordshuffle.com/bands/testband', " +
      "'https://nordshuffle.com/epk.pdf', 'https://youtu.be/live1\nhttps://youtu.be/studio1', 'juli 2027', '', '2026-01-01 00:00:00')",
  );
  return Number(db.one<{ id: number }>("SELECT id FROM bands WHERE name = 'Testband'")?.id);
}

/** Lager utkast via forhåndsvisningen og sender det (eller registrerer som sendt) uendret. */
export async function send(
  c: Client,
  csrf: string,
  oid: number,
  kind: string,
  opts: { band?: string; lang?: string; grunn?: string; action?: string } = {},
): Promise<Res> {
  const q = new URLSearchParams({
    kind,
    band_id: opts.band ?? "",
    lang: opts.lang ?? "",
    grunn: opts.grunn ?? "they fit your Friday blues nights",
  });
  const page = await c.get(`/admin/arrangorer/${oid}/henvendelse?${q}`);
  const d = draftOf(page.text);
  return c.post(`/admin/arrangorer/${oid}/henvendelse`, {
    csrf,
    kind,
    lang: opts.lang || (/name="lang" value="([^"]*)"/.exec(page.text)?.[1] ?? "en"),
    band_id: opts.band ?? "",
    template: d.template,
    queue_id: "",
    subject: d.subject,
    body: d.body,
    action: opts.action ?? "send",
  });
}

export function backdate(db: FakeD1, oid: number, days: number): void {
  const ts = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 19).replace("T", " ");
  db.run("UPDATE outreach SET sent_at = ? WHERE organizer_id = ?", ts, oid);
}

/** Leser msg/err fra en redirect-adresse. */
export const msgOf = (location: string): string => {
  const q = new URL(location, "https://x").searchParams;
  return `${q.get("msg") ?? ""} ${q.get("err") ?? ""}`;
};
