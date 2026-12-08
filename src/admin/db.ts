// Lagringslag mot Cloudflare D1 (bindingen DB i wrangler.jsonc). I testene brukes en SQLite-variant med samme API.
//
// Migreringer kjøres automatisk ved første forespørsel til /admin, hver bare én gang
// (versjonen lagres i admin_meta):
//   1: migrations/0001_init.sql + seed/seed.sql (53 arrangører). Seed kjøres bare på en tom database,
//      så slettede arrangører kommer ikke tilbake.
//   2: migrations/0002_contacts.sql (alternativ e-post, Facebook, verifisert) + seed/contacts.sql
//      (verifiserte kontakter: oppdaterer kontaktinfo, legger til manglende, rører ikke status/historikk).
//   7: migrations/0004_submissions.sql (innsendinger fra bandskjemaet og redigerte bandprofiler).
//   8: migrations/0005_organizer_leads.sql (henvendelser fra arrangører via skjemaet på /join).
import MIGRATION_1 from "../../migrations/0001_init.sql?raw";
import MIGRATION_2 from "../../migrations/0002_contacts.sql?raw";
import MIGRATION_3 from "../../migrations/0003_contact_list.sql?raw";
import MIGRATION_4 from "../../migrations/0004_submissions.sql?raw";
import MIGRATION_5 from "../../migrations/0005_organizer_leads.sql?raw";
import CONTACTS_SQL from "../../seed/contacts.sql?raw";
import CZ_SK_SQL from "../../seed/cz-sk.sql?raw";
import CONTACT_LIST_SQL from "../../seed/contact-list.sql?raw";
import CONTACT_LIST_2_SQL from "../../seed/contact-list-2.sql?raw";
import CONTACT_LIST_3_SQL from "../../seed/contact-list-3.sql?raw";
import SEED_SQL from "../../seed/seed.sql?raw";

export type Param = string | number | null;

/** Det lille utsnittet av D1-API-et vi bruker. */
export interface D1Statement {
  bind(...values: Param[]): D1Statement;
  all<T = unknown>(): Promise<{ results?: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ meta?: { last_row_id?: number | null } }>;
}
export interface D1Like {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown>;
}

export const SCHEMA_VERSION = "8";

export class Db {
  constructor(readonly d1: D1Like) {}

  private stmt(sql: string, params: Param[]): D1Statement {
    const s = this.d1.prepare(sql);
    return params.length ? s.bind(...params) : s;
  }

  async all<T>(sql: string, params: Param[] = []): Promise<T[]> {
    const r = await this.stmt(sql, params).all<T>();
    return r.results ?? [];
  }

  async one<T>(sql: string, params: Param[] = []): Promise<T | null> {
    return (await this.stmt(sql, params).first<T>()) ?? null;
  }

  async run(sql: string, params: Param[] = []): Promise<number> {
    const r = await this.stmt(sql, params).run();
    return Number(r.meta?.last_row_id ?? 0);
  }

  async batch(list: string[]): Promise<void> {
    if (list.length) await this.d1.batch(list.map((sql) => this.d1.prepare(sql)));
  }
}

/** Deler et SQL-skript i enkeltsetninger. Fjerner kommentarer og respekterer '...'-strenger. */
export function splitSql(script: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inStr = false;
  for (let i = 0; i < script.length; i++) {
    const ch = script[i];
    if (inStr) {
      cur += ch;
      if (ch === "'") inStr = false;
      continue;
    }
    if (ch === "'") {
      inStr = true;
      cur += ch;
    } else if (ch === "-" && script[i + 1] === "-") {
      while (i < script.length && script[i] !== "\n") i++;
      cur += "\n";
    } else if (ch === ";") {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const ready = new WeakMap<object, Promise<void>>();

export function ensureSchema(db: Db): Promise<void> {
  let p = ready.get(db.d1);
  if (!p) {
    p = migrate(db).catch((e: unknown) => {
      ready.delete(db.d1);
      throw e;
    });
    ready.set(db.d1, p);
  }
  return p;
}

async function migrate(db: Db): Promise<void> {
  let meta: { value: string } | null = null;
  try {
    meta = await db.one<{ value: string }>("SELECT value FROM admin_meta WHERE key = 'schema'");
  } catch {
    meta = null; // tabellen finnes ikke ennå
  }
  const current = meta ? Number(meta.value) || 1 : 0;
  if (current >= Number(SCHEMA_VERSION)) return;
  const stmts: string[] = [];
  if (current < 1) stmts.push(...splitSql(MIGRATION_1), ...splitSql(SEED_SQL));
  if (current < 2) stmts.push(...splitSql(MIGRATION_2), ...splitSql(CONTACTS_SQL));
  if (current < 3) stmts.push(...splitSql(CZ_SK_SQL));
  if (current < 4) stmts.push(...splitSql(MIGRATION_3), ...splitSql(CONTACT_LIST_SQL));
  if (current < 5) stmts.push(...splitSql(CONTACT_LIST_2_SQL));
  if (current < 6) stmts.push(...splitSql(CONTACT_LIST_3_SQL));
  if (current < 7) stmts.push(...splitSql(MIGRATION_4));
  if (current < 8) stmts.push(...splitSql(MIGRATION_5));
  stmts.push(
    `INSERT INTO admin_meta (key, value) VALUES ('schema', '${SCHEMA_VERSION}') ` +
      "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  await db.batch(stmts);
}

// ---- tid (alltid UTC, samme format som i databasen) ----

function fmt(d: Date): string {
  return d.toISOString().slice(0, 19).replace("T", " ");
}
export const now = (): string => fmt(new Date());
export const ago = (ms: { days?: number; minutes?: number }): string =>
  fmt(new Date(Date.now() - ((ms.days ?? 0) * 86400 + (ms.minutes ?? 0) * 60) * 1000));
export const today = (): string => new Date().toISOString().slice(0, 10);
export const parseTs = (ts: string): number => Date.parse(ts.replace(" ", "T") + "Z");
