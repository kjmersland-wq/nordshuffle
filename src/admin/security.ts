// Passordhash (PBKDF2-SHA256 via Web Crypto), signerte cookies og tilfeldige tokens.
//
// Hashformat: pbkdf2_sha256$<runder>$<salt b64url>$<hash b64url>  (samme som Python-versjonen)
// Maks 100 000 runder: det er det høyeste Cloudflare Workers tillater for PBKDF2.

export const DEFAULT_ITERATIONS = 100_000;
export const MAX_ITERATIONS = 100_000;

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

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(
  password: string,
  iterations = DEFAULT_ITERATIONS,
  salt?: Uint8Array,
): Promise<string> {
  if (iterations > MAX_ITERATIONS)
    throw new Error(`Maks ${MAX_ITERATIONS} runder i Cloudflare Workers`);
  const s = salt ?? crypto.getRandomValues(new Uint8Array(16));
  const dk = await pbkdf2(password, s, iterations);
  return `pbkdf2_sha256$${iterations}$${b64e(s)}$${b64e(dk)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) return false;
  let salt: Uint8Array, expected: Uint8Array;
  try {
    salt = b64d(parts[2] ?? "");
    expected = b64d(parts[3] ?? "");
  } catch {
    return false;
  }
  return equal(await pbkdf2(password, salt, iterations), expected);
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
