import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { canonicalRedirect } from "./lib/canonical-host";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
// Skjult adminpanel på /admin (ikke lenket, noindex). Lastes bare ved behov og berører ikke resten av siden.
function isAdminPath(request: Request): boolean {
  const { pathname } = new URL(request.url);
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // nordshuffle.com → https://www.nordshuffle.com (301, alle undersider).
    const redirect = canonicalRedirect(request);
    if (redirect) return redirect;
    const { pathname } = new URL(request.url);
    // Bandskjemaet (/api/band-innsending), arrangørskjemaet (/api/arrangor) og bilder til publiserte band (/media/band/:id).
    if (pathname === "/api/band-innsending" || pathname === "/api/arrangor" || pathname.startsWith("/media/band/")) {
      const { handlePublic } = await import("./admin/public");
      return handlePublic(request, (env ?? {}) as Record<string, unknown>);
    }
    if (isAdminPath(request)) {
      const { handleAdmin } = await import("./admin/app");
      return handleAdmin(request, (env ?? {}) as Record<string, unknown>);
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
