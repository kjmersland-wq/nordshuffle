// www.nordshuffle.com er hovedadressen. nordshuffle.com (uten www) og http sendes dit med 301,
// med samme sti og spørrestreng. Andre verter (localhost, *.workers.dev, forhåndsvisninger) røres ikke.
export const CANONICAL_HOST = "www.nordshuffle.com";
const APEX = "nordshuffle.com";

export function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  if (host !== APEX && host !== CANONICAL_HOST) return null;
  if (host === CANONICAL_HOST && url.protocol === "https:") return null;
  const target = `https://${CANONICAL_HOST}${url.pathname}${url.search}`;
  return new Response(null, {
    status: 301,
    headers: { Location: target, "Cache-Control": "public, max-age=86400" },
  });
}
