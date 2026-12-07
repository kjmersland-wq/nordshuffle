#!/usr/bin/env node
// Bygger seed/seed.sql fra seed/organizers.csv. Kjør på nytt hvis du endrer CSV-en:
//   node scripts/build-seed.mjs
// seed.sql bruker INSERT ... WHERE NOT EXISTS, så den kan kjøres flere ganger uten duplikater.
// Språk settes ut fra land. E-post gjettes aldri: tomme felt forblir tomme.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANG = { PL: "pl", EE: "et", LV: "lv", LT: "lt", DE: "de", NO: "no" };
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";

const lines = readFileSync(join(ROOT, "seed/organizers.csv"), "utf8")
  .replace(/^﻿/, "")
  .trim()
  .split(/\r?\n/);
const head = lines.shift().split(";");
const rows = lines.map((l) => Object.fromEntries(l.split(";").map((v, i) => [head[i], v.trim()])));
const ts = "2026-12-07 00:00:00";
const out = [
  "-- Generert av scripts/build-seed.mjs fra seed/organizers.csv. Ikke rediger for hånd.",
  `-- ${rows.length} arrangører.`,
];
for (const r of rows) {
  const c = r.country.toUpperCase();
  const vals = [
    c,
    r.type,
    r.name,
    r.city,
    r.website,
    (r.booking_email || "").toLowerCase(),
    LANG[c] || "en",
  ];
  out.push(
    "INSERT INTO organizers (country, type, name, city, website, email, language, status, created_at, updated_at) " +
      `SELECT ${vals.map(q).join(", ")}, 'ny', ${q(ts)}, ${q(ts)} ` +
      `WHERE NOT EXISTS (SELECT 1 FROM organizers WHERE country = ${q(c)} AND name = ${q(vals[2])});`,
  );
}
writeFileSync(join(ROOT, "seed/seed.sql"), out.join("\n") + "\n");
console.log(`Skrev seed/seed.sql (${rows.length} arrangører)`);
