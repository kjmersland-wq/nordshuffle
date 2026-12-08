// Innloggingssjekk, signerte cookies og tilfeldige tokens (Web Crypto).
//
// Passordet ligger som Cloudflare-secret ADMIN_PASSWORD. Ved innlogging hashes både det som
// er skrevet inn og secreten med SHA-256, og hashene sammenlignes i konstant tid.
// Passordet lagres aldri i databasen, i cookies eller i logger.

const enc = new TextEncoder();

export function b64e(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64d(s: string): Uint8Array {
  const norm = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(norm + "=".repeat((4 - (norm.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function equal(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

/** Sammenligner to tekster i konstant tid (via SHA-256), så lengde og innhold ikke lekker. */
export async function safeEqual(input: string, expected: string): Promise<boolean> {
  if (!expected) return false;
  const [a, b] = await Promise.all([sha256(input), sha256(expected)]);
  return equal(a, b);
}

/** Riktig e-post og passord for den ene admin-brukeren. Sjekker begge, uansett om e-posten er feil. */
export async function checkLogin(
  email: string,
  password: string,
  adminEmail: string,
  adminPassword: string,
): Promise<boolean> {
  if (!adminEmail || !adminPassword) return false;
  const [okEmail, okPassword] = await Promise.all([
    safeEqual(email.trim().toLowerCase(), adminEmail),
    safeEqual(password, adminPassword),
  ]);
  return okEmail && okPassword;
}

// ---- signerte verdier (sesjon og CSRF-cookie) ----

export type Signed = { x: number } & Record<string, unknown>;

async function hmac(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64e(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload))));
}

export async function sign(data: Signed, secret: string): Promise<string> {
  const payload = b64e(enc.encode(JSON.stringify(data)));
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function unsign(
  token: string | null | undefined,
  secret: string,
): Promise<Signed | null> {
  if (!token || !secret || !token.includes(".")) return null;
  const i = token.lastIndexOf(".");
  const payload = token.slice(0, i);
  const sig = token.slice(i + 1);
  if (!equal(enc.encode(sig), enc.encode(await hmac(secret, payload)))) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(b64d(payload))) as unknown;
    if (!data || typeof data !== "object") return null;
    const d = data as Signed;
    if (typeof d.x !== "number" || d.x < Date.now() / 1000) return null;
    return d;
  } catch {
    return null;
  }
}

export function newToken(): string {
  return b64e(crypto.getRandomValues(new Uint8Array(24)));
}
