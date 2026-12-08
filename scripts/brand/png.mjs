// Nordshuffle-profil: kjøres fra en egen mappe med `npm i --no-save @fontsource/bebas-neue @fontsource/archivo opentype.js playwright-core sharp`.
// Rekkefølge: logo.mjs → png.mjs → og.mjs. Utdata i ./out kopieres til public/, public/brand og public/og.
import sharp from "sharp";
import fs from "node:fs";
const C = { bg: "#0e0c0a", stem: "#ede7db", hi: "#cb5833", lo: "#f1aa47" };
const mark = (x0, y0, s) => {
  const r = (x, y, w, h, f) => `<rect x="${x0 + x * s}" y="${y0 + y * s}" width="${w * s}" height="${h * s}" fill="${f}"/>`;
  return r(8, 8, 12, 48, C.stem) + r(22, 8, 9, 26, C.hi) + r(33, 30, 9, 26, C.lo) + r(44, 8, 12, 48, C.stem);
};
const icon = (size, { rounded = true, pad = 0 } = {}) => {
  // pad: andel av flaten rundt motivet (maskerbar: motivet innenfor sirkelen i midten)
  const s = (size * (1 - 2 * pad)) / 64;
  const off = size * pad;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" ${rounded ? `rx="${size * 0.1875}"` : ""} fill="${C.bg}"/>${mark(off, off, s)}</svg>`);
};
fs.mkdirSync("out/png", { recursive: true });
const png = (buf, file, w) => sharp(buf, { density: 600 }).resize(w).png({ compressionLevel: 9 }).toFile(file);
// Transparente logofiler
for (const v of ["dark", "light"]) {
  await png(fs.readFileSync(`out/nordshuffle-logo-${v}.svg`), `out/png/nordshuffle-logo-${v}.png`, 2000);
  await png(fs.readFileSync(`out/nordshuffle-mark-${v}.svg`), `out/png/nordshuffle-mark-${v}.png`, 1024);
  await png(fs.readFileSync(`out/nordshuffle-wordmark-${v}.svg`), `out/png/nordshuffle-wordmark-${v}.png`, 2000);
}
// Ikoner: Apple (helt kvadrat, iOS runder selv), Android/PWA, maskerbar (rund beskjæring)
await sharp(icon(180, { rounded: false })).png().toFile("out/png/apple-touch-icon.png");
await sharp(icon(192)).png().toFile("out/png/icon-192.png");
await sharp(icon(512)).png().toFile("out/png/icon-512.png");
await sharp(icon(512, { rounded: false, pad: 0.12 })).png().toFile("out/png/icon-maskable-512.png");
// favicon.ico med 16, 32 og 48 px (PNG inni ICO)
const sizes = [16, 32, 48];
const imgs = await Promise.all(sizes.map((n) => sharp(icon(n)).png().toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((n, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(n, e); head.writeUInt8(n, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
  offset += imgs[i].length;
});
fs.writeFileSync("out/png/favicon.ico", Buffer.concat([head, ...imgs]));
console.log(fs.readdirSync("out/png"));
