#!/usr/bin/env node
// Bygger src/data/map-geo.ts (landegrenser som SVG-stier) fra world-atlas. Kjør på nytt bare hvis
// utsnittet eller landene skal endres:  node scripts/build-map.mjs
// Kartet tegnes som ren SVG på siden: ingen kartfliser, ingen tredjepartskall, ingen sporing.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { geoMercator, geoPath, geoBounds } from "d3-geo";
import { feature } from "topojson-client";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-50m.json"), "utf8"));
const all = feature(topo, topo.objects.countries).features;

// ISO 3166 numerisk → kode for landene vi dekker
const COVERED = {
  616: "PL",
  233: "EE",
  428: "LV",
  440: "LT",
  276: "DE",
  "040": "AT",
  756: "CH",
  203: "CZ",
  703: "SK",
};
const W = 1000;
const H = 900;
const VIEW = {
  type: "Feature",
  geometry: {
    type: "MultiPoint",
    coordinates: [
      [5.2, 45.6],
      [28.6, 59.8],
    ],
  },
};
const projection = geoMercator()
  .fitExtent(
    [
      [20, 20],
      [W - 20, H - 20],
    ],
    VIEW,
  )
  .clipExtent([
    [0, 0],
    [W, H],
  ]);
const path = geoPath(projection).digits(1);

const countries = [];
for (const f of all) {
  const [[x0, y0], [x1, y1]] = geoBounds(f);
  if (x1 < -5 || x0 > 40 || y1 < 40 || y0 > 66) continue;
  const d = path(f);
  if (!d) continue;
  const code = COVERED[f.id] ?? "";
  const entry = { code, d };
  if (code) {
    const [cx, cy] = path.centroid(f);
    entry.label = [Math.round(cx), Math.round(cy)];
  }
  countries.push(entry);
}
const [tx, ty] = projection.translate();
const out = `// Generert av scripts/build-map.mjs fra world-atlas (Natural Earth, public domain). Ikke rediger for hånd.
export const MAP = ${JSON.stringify({ width: W, height: H, k: projection.scale(), tx, ty })} as const;
export type MapCountry = { code: string; d: string; label?: [number, number] };
export const MAP_COUNTRIES: MapCountry[] = ${JSON.stringify(countries)};
`;
writeFileSync(join(ROOT, "src/data/map-geo.ts"), out);
console.log(
  `Skrev src/data/map-geo.ts (${countries.length} land, ${(out.length / 1024).toFixed(0)} KB)`,
);
