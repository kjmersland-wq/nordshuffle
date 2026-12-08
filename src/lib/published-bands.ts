// Bands published from /admin (band_profiles in D1, published = 1), merged with the static bands in src/data/bands.ts.
// Runs on the server only. Only the edited profile is read — never the raw text the band submitted.
import { createServerFn } from "@tanstack/react-start";
import { type Band, bands as staticBands } from "@/data/bands";

export const getPublishedBands = createServerFn({ method: "GET" }).handler(
  async (): Promise<Band[]> => {
    try {
      const { env } = await import("cloudflare:workers");
      const d1 = env["DB"];
      if (!d1) return [];
      const [{ Db, ensureSchema }, { publishedBands }] = await Promise.all([
        import("@/admin/db"),
        import("@/admin/profiles"),
      ]);
      const db = new Db(d1 as never);
      await ensureSchema(db);
      return await publishedBands(db);
    } catch (e) {
      console.error("[bands] could not read published bands", e);
      return [];
    }
  },
);

/** Static bands first, then published ones (a published band never replaces a static slug). */
export function mergeBands(published: Band[]): Band[] {
  const taken = new Set(staticBands.map((b) => b.slug));
  return [...staticBands, ...published.filter((b) => !taken.has(b.slug))];
}
