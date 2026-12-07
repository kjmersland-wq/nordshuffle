// Minimal typing for Cloudflare's TCP socket API (used only for Migadu SMTP in src/admin/mailer.ts).
declare module "cloudflare:sockets" {
  export function connect(
    address: { hostname: string; port: number },
    options?: { secureTransport?: "off" | "on" | "starttls"; allowHalfOpen?: boolean },
  ): unknown;
}
