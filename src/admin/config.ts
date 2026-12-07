// Innstillinger for /admin. Kommer fra Worker-env: vars i wrangler.jsonc og secrets satt i Cloudflare-dashbordet.

// Faste sperrer. Endres her, ikke i UI.
export const DAILY_LIMIT = 15; // maks e-poster per døgn (UTC)
export const ORGANIZER_PAUSE_DAYS = 30; // pause per arrangør (og per e-postadresse) før ny førstegangskontakt
export const FOLLOWUP_MIN_DAYS = 10; // tidligste oppfølging
export const LOGIN_MAX_FAILS = 5; // mislykkede innlogginger per IP ...
export const LOGIN_WINDOW_MIN = 15; // ... per 15 minutter
export const SESSION_HOURS = 12;

export const DEFAULT_ADMIN_EMAIL = "kjmersland@gmail.com";

/** copy = ingen sending: du kopierer teksten, sender selv og registrerer den. */
export type MailProvider = "copy" | "resend" | "smtp";

export interface Settings {
  adminEmail: string;
  adminPasswordHash: string;
  sessionSecret: string;
  provider: MailProvider;
  mailFrom: string;
  mailFromName: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
  resendApiKey: string;
  cookieSecure: boolean;
  configured: boolean;
}

export type Env = Record<string, unknown>;

function get(env: Env, name: string): string {
  const v = env[name];
  if (v === undefined || v === null) return "";
  return typeof v === "string" ? v : String(v);
}

export function loadSettings(env: Env): Settings {
  const adminEmail = (get(env, "ADMIN_EMAIL") || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const adminPasswordHash = get(env, "ADMIN_PASSWORD_HASH").trim();
  const resendApiKey = get(env, "RESEND_API_KEY").trim();
  const smtpPassword = get(env, "SMTP_PASSWORD");

  // Én secret kobler på e-post: RESEND_API_KEY → Resend, SMTP_PASSWORD → Migadu SMTP.
  // MAIL_PROVIDER (copy | resend | smtp) kan overstyre, f.eks. for å slå sending av igjen.
  const explicit = get(env, "MAIL_PROVIDER").trim().toLowerCase();
  let provider: MailProvider = resendApiKey ? "resend" : smtpPassword ? "smtp" : "copy";
  if (explicit === "copy" || explicit === "resend" || explicit === "smtp") provider = explicit;

  // Sesjonsnøkkel: SESSION_SECRET hvis satt, ellers avledet av passordhashen (byttes passordet, logges alle ut).
  const explicitSecret = get(env, "SESSION_SECRET");
  const sessionSecret =
    explicitSecret.length >= 16
      ? explicitSecret
      : adminPasswordHash
        ? `ns-admin-session:${adminPasswordHash}`
        : "";

  return {
    adminEmail,
    adminPasswordHash,
    sessionSecret,
    provider,
    mailFrom: get(env, "MAIL_FROM") || "kjell@nordshuffle.com",
    mailFromName: get(env, "MAIL_FROM_NAME") || "Kjell Mersland",
    smtpHost: get(env, "SMTP_HOST") || "smtp.migadu.com",
    smtpPort: Number(get(env, "SMTP_PORT") || 465) || 465,
    smtpUser: get(env, "SMTP_USER"), // tom = avsenderadressen
    smtpPassword,
    resendApiKey,
    cookieSecure: !["0", "false", "no"].includes(get(env, "COOKIE_SECURE").toLowerCase()),
    configured: Boolean(
      adminEmail && adminPasswordHash.startsWith("pbkdf2_sha256$") && sessionSecret,
    ),
  };
}
