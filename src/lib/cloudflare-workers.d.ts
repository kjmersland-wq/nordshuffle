// Minimal typing for the Workers runtime module (bindings from wrangler.jsonc).
declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
