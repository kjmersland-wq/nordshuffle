// Skjemaet for interesserte arrangører (/join, alle språk). Valideringen brukes både i nettleseren og på
// serveren (/api/arrangor). Feil returneres som koder, så hver språkversjon viser sin egen tekst.
export type LeadError = "required" | "email" | "url" | "tooLong";
export type LeadErrors = Record<string, LeadError>;

export const LEAD_COUNTRIES = [
  "PL",
  "EE",
  "LV",
  "LT",
  "CZ",
  "SK",
  "DE",
  "AT",
  "CH",
  "OTHER",
] as const;
export const LEAD_TYPES = ["club", "festival"] as const;
export const LEAD_LIMITS: Record<string, number> = {
  orgName: 150,
  city: 100,
  web: 300,
  email: 200,
  contactName: 120,
  message: 3000,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** «facebook.com/klubben» og «www.klubb.pl» godtas og får https:// foran. */
export function normalizeWeb(v: string): string {
  const s = v.trim();
  if (!s) return "";
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withProto);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || /\s/.test(s)) return "";
    return u.toString();
  } catch {
    return "";
  }
}

type Fd = { get(k: string): FormDataEntryValue | null };

export function validateLead(fd: Fd): LeadErrors {
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const e: LeadErrors = {};
  for (const k of ["orgName", "city", "country", "type", "web", "email"])
    if (!get(k)) e[k] = "required";
  if (get("country") && !(LEAD_COUNTRIES as readonly string[]).includes(get("country")))
    e["country"] = "required";
  if (get("type") && !(LEAD_TYPES as readonly string[]).includes(get("type")))
    e["type"] = "required";
  if (get("web") && !normalizeWeb(get("web"))) e["web"] = "url";
  if (get("email") && !EMAIL_RE.test(get("email"))) e["email"] = "email";
  for (const [k, max] of Object.entries(LEAD_LIMITS))
    if (!e[k] && get(k).length > max) e[k] = "tooLong";
  return e;
}

export interface LeadInput {
  org_name: string;
  city: string;
  country: string;
  type: string;
  web: string;
  email: string;
  contact_name: string;
  message: string;
  lang: string;
}

export function parseLead(fd: Fd, lang: string): LeadInput {
  const get = (k: string) =>
    String(fd.get(k) ?? "")
      .replace(/\r\n/g, "\n")
      .trim();
  return {
    org_name: get("orgName"),
    city: get("city"),
    country: get("country") === "OTHER" ? "" : get("country"),
    type: get("type"),
    web: normalizeWeb(get("web")),
    email: get("email").toLowerCase(),
    contact_name: get("contactName"),
    message: get("message"),
    lang,
  };
}
