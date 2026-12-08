// Nordshuffle-profil: kjøres fra en egen mappe med `npm i --no-save @fontsource/bebas-neue @fontsource/archivo opentype.js playwright-core sharp`.
// Rekkefølge: logo.mjs → png.mjs → og.mjs. Utdata i ./out kopieres til public/, public/brand og public/og.
import { chromium } from "playwright-core";
import sharp from "sharp";
import fs from "node:fs";
const ff = (p) => fs.readFileSync("node_modules/@fontsource/" + p).toString("base64");
const css = `
@font-face{font-family:Bebas;src:url(data:font/woff2;base64,${ff("bebas-neue/files/bebas-neue-latin-400-normal.woff2")}) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:Bebas;src:url(data:font/woff2;base64,${ff("bebas-neue/files/bebas-neue-latin-ext-400-normal.woff2")}) format("woff2");unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:Archivo;font-weight:600;src:url(data:font/woff2;base64,${ff("archivo/files/archivo-latin-600-normal.woff2")}) format("woff2");unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Archivo;font-weight:600;src:url(data:font/woff2;base64,${ff("archivo/files/archivo-latin-ext-600-normal.woff2")}) format("woff2");unicode-range:U+0100-02AF}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#0e0c0a;color:#ede7db;overflow:hidden;position:relative;font-family:Archivo}
.glow{position:absolute;inset:0;background:radial-gradient(900px 520px at 88% 112%,rgba(203,88,51,.30),transparent 62%),radial-gradient(700px 400px at -10% -20%,rgba(241,170,71,.08),transparent 60%)}
.grain{position:absolute;inset:0;opacity:.07;background-image:radial-gradient(#ede7db 1px,transparent 1.2px);background-size:6px 6px}
.beat{position:absolute;right:72px;bottom:0;display:flex;align-items:flex-end;gap:14px;opacity:.95}
.beat i{display:block;width:30px}
.wrap{position:absolute;left:80px;top:72px;right:80px;bottom:64px;display:flex;flex-direction:column}
.logo{height:64px}
.logo svg{height:64px;width:auto}
h1{font-family:Bebas;font-weight:400;text-transform:uppercase;line-height:.9;letter-spacing:.005em;margin-top:auto;max-width:860px}
h1 .a{display:block;color:#ede7db}
h1 .b{display:block;color:#cb5833}
.foot{margin-top:30px;display:flex;align-items:center;gap:20px;font-size:23px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;color:#b2aa9d}
.foot .url{color:#f1aa47;letter-spacing:.06em;text-transform:none}
.foot .rule{width:48px;height:4px;background:#f1aa47}
`;
const OG = {
  en: ["Norwegian blues, roots & jazz", "straight to your stage", "From Norway · Clubs & festivals"],
  pl: ["Norweski blues, roots i jazz", "prosto na Twoją scenę", "Z Norwegii · Kluby i festiwale"],
  et: ["Norra blues, roots ja jazz", "otse sinu lavale", "Norrast · Klubid ja festivalid"],
  lv: ["Norvēģijas blūzs, roots un džezs", "tieši uz tavas skatuves", "No Norvēģijas · Klubi un festivāli"],
  lt: ["Norvegijos bliuzas, roots ir džiazas", "tiesiai į jūsų sceną", "Iš Norvegijos · Klubai ir festivaliai"],
  de: ["Norwegischer Blues, Roots & Jazz", "direkt auf Ihre Bühne", "Aus Norwegen · Clubs & Festivals"],
  no: ["Norsk blues, roots og jazz", "rett til din scene", "Fra Norge · Klubber og festivaler"],
};
const logo = fs.readFileSync("out/nordshuffle-logo-dark.svg", "utf8").replace(/width="\d+" height="\d+" /, "");
// Shuffle-rytme: lang–kort, som på siden
const bars = [[300, "#cb5833"], [150, "#f1aa47"], [380, "#cb5833"], [190, "#f1aa47"], [250, "#cb5833"], [125, "#f1aa47"]]
  .map(([h, c], i) => `<i style="height:${h}px;background:${c};margin-right:${i % 2 ? 22 : 0}px;opacity:${0.16 + i * 0.02}"></i>`).join("");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
fs.mkdirSync("out/og", { recursive: true });
for (const [lang, [a, bb, foot]] of Object.entries(OG)) {
  await p.setContent(`<!doctype html><html lang="${lang}"><style>${css}</style><body><div class="glow"></div><div class="grain"></div><div class="beat">${bars}</div>
  <div class="wrap"><div class="logo">${logo}</div><h1><span class="a">${a}</span><span class="b">${bb}</span></h1>
  <div class="foot"><span class="rule"></span><span>${foot}</span><span class="url">nordshuffle.com</span></div></div></body></html>`);
  await p.evaluate(() => document.fonts.ready);
  // Største skrift som får begge linjene på én linje hver innenfor 1040 px
  await p.evaluate(() => {
    const h = document.querySelector("h1");
    let size = 128;
    h.style.fontSize = size + "px";
    const fits = () => [...h.children].every((s) => { s.style.whiteSpace = "nowrap"; s.style.display = "inline-block"; const w = s.getBoundingClientRect().width; s.style.display = "block"; return w <= 1040; });
    while (!fits() && size > 60) { size -= 2; h.style.fontSize = size + "px"; }
    h.style.maxWidth = "none";
  });
  const png = await p.screenshot({ type: "png" });
  await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toFile(`out/og/og-${lang}.jpg`);
}
await b.close();
console.log(fs.readdirSync("out/og").map((f) => f + " " + fs.statSync("out/og/" + f).size));
