// Test stub: SMTP is never used in tests.
export function connect(): never {
  throw new Error("cloudflare:sockets is not available in tests");
}
