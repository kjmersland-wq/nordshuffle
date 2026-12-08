// Nordshuffle-profil: kjøres fra en egen mappe med `npm i --no-save @fontsource/bebas-neue @fontsource/archivo opentype.js playwright-core sharp`.
// Rekkefølge: logo.mjs → png.mjs → og.mjs. Utdata i ./out kopieres til public/, public/brand og public/og.
import opentype from "opentype.js";
import fs from "node:fs";
const font = opentype.parse(fs.readFileSync("node_modules/@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff").buffer);
const C = {
  dark: { bg: "#0e0c0a", nord: "#ede7db", shuffle: "#cb5833", stem: "#ede7db", hi: "#cb5833", lo: "#f1aa47" },
  light: { bg: "#ede7db", nord: "#130e0b", shuffle: "#ad411c", stem: "#130e0b", hi: "#ad411c", lo: "#b97515" },
};
// Merket: en N av fire søyler. Stammene er hele, diagonalen er to slag i shuffle-rytme (høyt – lavt).
// Rutenett 64 × 64, motiv 8..56.
function mark(c, x0 = 0, y0 = 0, s = 1) {
  const r = (x, y, w, h, f) => `<rect x="${x0 + x * s}" y="${y0 + y * s}" width="${w * s}" height="${h * s}" fill="${f}"/>`;
  return [r(8, 8, 12, 48, c.stem), r(22, 8, 9, 26, c.hi), r(33, 30, 9, 26, c.lo), r(44, 8, 12, 48, c.stem)].join("");
}
function text(str, x, baseline, size, fill) {
  const p = font.getPath(str, x, baseline, size);
  p.fill = fill;
  return p;
}
function wordmark(c, x, capTop, capH) {
  // Bebas: versalhøyde = 1400/2000 em. Regn ut størrelsen så versalene blir capH høye.
  const capRatio = (font.tables.os2.sCapHeight || 1400) / font.unitsPerEm;
  const size = capH / capRatio;
  const base = capTop + capH;
  const tracking = size * 0.02;
  let out = "", cx = x;
  for (const [part, fill] of [["NORD", c.nord], ["SHUFFLE", c.shuffle]]) {
    for (const ch of part) {
      const g = font.charToGlyph(ch);
      const p = g.getPath(cx, base, size);
      out += `<path d="${p.toPathData(2)}" fill="${fill}"/>`;
      cx += (g.advanceWidth / font.unitsPerEm) * size + tracking;
    }
  }
  return { svg: out, width: cx - tracking - x };
}
const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;
fs.mkdirSync("out", { recursive: true });
for (const [name, c] of Object.entries(C)) {
  // Merke alene (transparent)
  fs.writeFileSync(`out/nordshuffle-mark-${name}.svg`, svg(64, 64, mark(c), "Nordshuffle"));
  // Liggende logo: merke + ordbilde. Merkets motiv er 48 høyt (y 8..56); versalene får samme høyde.
  const s = 2; // skala for merket
  const capH = 48 * s;
  const wm = wordmark(c, 64 * s + 0, 8 * s, capH);
  const W = Math.ceil(64 * s + wm.width + 8 * s), H = 64 * s;
  fs.writeFileSync(`out/nordshuffle-logo-${name}.svg`, svg(W, H, mark(c, 0, 0, s) + wm.svg, "Nordshuffle"));
  // Bare ordbilde
  const w2 = wordmark(c, 0, 0, 100);
  fs.writeFileSync(`out/nordshuffle-wordmark-${name}.svg`, svg(Math.ceil(w2.width), 100, w2.svg, "Nordshuffle"));
}
// Favicon: merket på mørk, avrundet flate (leses godt i både lys og mørk fane).
fs.writeFileSync("out/favicon.svg", svg(64, 64, `<rect width="64" height="64" rx="12" fill="${C.dark.bg}"/>` + mark(C.dark), "Nordshuffle"));
console.log(fs.readdirSync("out"));
