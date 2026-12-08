// Innstillinger og maler som lagres i D1 (redigeres i /admin).
import { DAILY_LIMIT, type Settings } from "./config";
import { type Db, now } from "./db";
import {
  DEFAULT_SIGNATURE,
  type Kind,
  type Lang,
  type Template,
  defaultTemplate,
} from "./mail-templates";

export interface AppSettings {
  mailFrom: string;
  mailFromName: string;
  signature: string;
  dailyLimit: number;
  /** Hvor varsel om nye bandinnsendinger sendes. Tom = ingen varsel. */
  notifyEmail: string;
}

export async function getAppSettings(db: Db, s: Settings): Promise<AppSettings> {
  const rows = await db.all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const limit = Number(m.get("daily_limit") ?? DAILY_LIMIT);
  return {
    mailFrom: m.get("mail_from") || s.mailFrom,
    mailFromName: m.get("mail_from_name") || s.mailFromName,
    signature: m.get("signature") || DEFAULT_SIGNATURE,
    dailyLimit: Number.isFinite(limit)
      ? Math.max(1, Math.min(DAILY_LIMIT, Math.floor(limit)))
      : DAILY_LIMIT,
    notifyEmail: m.get("notify_email") ?? "",
  };
}

export async function saveSetting(db: Db, key: string, value: string): Promise<void> {
  await db.run(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, value],
  );
}

/** Settings med avsender fra Innstillinger (brukes når e-post sendes). */
export const withSender = (s: Settings, a: AppSettings): Settings => ({
  ...s,
  mailFrom: a.mailFrom,
  mailFromName: a.mailFromName,
});

export async function getTemplate(
  db: Db,
  kind: Kind,
  lang: Lang,
): Promise<{ tpl: Template; custom: boolean }> {
  const row = await db.one<Template>(
    "SELECT subject, body FROM templates WHERE kind = ? AND lang = ?",
    [kind, lang],
  );
  return row
    ? { tpl: { subject: row.subject, body: row.body }, custom: true }
    : { tpl: defaultTemplate(kind, lang), custom: false };
}

export async function saveTemplate(db: Db, kind: Kind, lang: Lang, tpl: Template): Promise<void> {
  await db.run(
    "INSERT INTO templates (kind, lang, subject, body, updated_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(kind, lang) DO UPDATE SET subject = excluded.subject, body = excluded.body, updated_at = excluded.updated_at",
    [kind, lang, tpl.subject, tpl.body, now()],
  );
}

export async function resetTemplate(db: Db, kind: Kind, lang: Lang): Promise<void> {
  await db.run("DELETE FROM templates WHERE kind = ? AND lang = ?", [kind, lang]);
}
