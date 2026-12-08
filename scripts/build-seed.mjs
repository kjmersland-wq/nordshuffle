#!/usr/bin/env node
// Bygger seed/seed.sql fra seed/organizers.csv. Kjør på nytt hvis du endrer CSV-en:
//   node scripts/build-seed.mjs
// seed.sql bruker INSERT ... WHERE NOT EXISTS, så den kan kjøres flere ganger uten duplikater.
// Språk settes ut fra land. E-post gjettes aldri: tomme felt forblir tomme.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANG = { PL: "pl", EE: "et", LV: "lv", LT: "lt", DE: "de", AT: "de", CH: "de", NO: "no" };
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";

function readCsv(file) {
  const lines = readFileSync(join(ROOT, file), "utf8")
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  const head = lines.shift().split(";");
  return lines.map((l) => Object.fromEntries(l.split(";").map((v, i) => [head[i], v.trim()])));
}
const rows = readCsv("seed/organizers.csv");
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

// ---- verifiserte kontakter (seed/verified-contacts.csv → seed/contacts.sql) ----
// Oppdaterer e-post, alternativ e-post, nettside og Facebook for arrangører som finnes (samme land
// og navn), og legger til de som mangler. Status, historikk og kommentarer røres ikke.
// Tomme felt i CSV-en overskriver ikke det som står fra før.
const VERIFIED = "2026-12-08";
const vts = `${VERIFIED} 00:00:00`;
const keep = (col, v) => `COALESCE(NULLIF(${q(v)}, ''), ${col})`;

// verified: dato for verifiserte lister, "" for lister som ikke er sjekket (da røres ikke
// verified-feltet på eksisterende rader).
// exact: alternativ e-post og nettside settes nøyaktig som i CSV-en (tomt felt tømmer).
// list: radene settes inn i den interne kontaktlisten (in_list = '1').
// reset: listen ER hele kontaktlisten; alle andre tas ut av den først.
function buildContacts({
  csv,
  sql,
  verified,
  updatedText,
  addedText,
  exact = false,
  list = false,
  reset = false,
}) {
  const contacts = readCsv(csv);
  const out = [
    `-- Generert av scripts/build-seed.mjs fra ${csv}. Ikke rediger for hånd.`,
    `-- ${contacts.length} kontakter (${verified ? "verifisert " + verified : "ikke verifisert"}).`,
  ];
  if (reset) out.push("UPDATE organizers SET in_list = '';");
  for (const r of contacts) {
    const c = r.country.toUpperCase();
    const match = `country = ${q(c)} AND name = ${q(r.name)}`;
    const email = r.email.toLowerCase();
    const alt = r.alt_email.toLowerCase();
    const altV = exact ? q(alt) : keep("alt_email", alt);
    const webV = exact ? q(r.website) : keep("website", r.website);
    const extra = (verified ? `, verified = ${q(verified)}` : "") + (list ? ", in_list = '1'" : "");
    const cols = [
      "country",
      "type",
      "name",
      "city",
      "website",
      "email",
      "alt_email",
      "facebook",
      "verified",
      "language",
    ];
    const vals = [
      c,
      r.type,
      r.name,
      r.city,
      r.website,
      email,
      alt,
      r.facebook,
      verified,
      LANG[c] || "en",
    ];
    if (list) (cols.push("in_list"), vals.push("1"));
    out.push(
      `INSERT INTO events (organizer_id, at, kind, text) SELECT id, ${q(vts)}, 'info', ` +
        `${q(updatedText)} FROM organizers WHERE ${match} AND ` +
        `(email != ${q(email)} OR alt_email != ${altV} OR website != ${webV} OR facebook != ${keep("facebook", r.facebook)});`,
      `UPDATE organizers SET email = ${q(email)}, alt_email = ${altV}, website = ${webV}, ` +
        `facebook = ${keep("facebook", r.facebook)}, city = ${keep("city", r.city)}${extra} WHERE ${match};`,
      `INSERT INTO organizers (${cols.join(", ")}, status, created_at, updated_at) ` +
        `SELECT ${vals.map(q).join(", ")}, 'ny', ${q(vts)}, ${q(vts)} ` +
        `WHERE NOT EXISTS (SELECT 1 FROM organizers WHERE ${match});`,
      `INSERT INTO events (organizer_id, at, kind, text) SELECT id, ${q(vts)}, 'info', ${q(addedText)} ` +
        `FROM organizers WHERE ${match} AND created_at = ${q(vts)} AND NOT EXISTS (SELECT 1 FROM events e WHERE e.organizer_id = organizers.id);`,
    );
  }
  writeFileSync(join(ROOT, sql), out.join("\n") + "\n");
  console.log(`Skrev ${sql} (${contacts.length} kontakter)`);
}

buildContacts({
  csv: "seed/verified-contacts.csv",
  sql: "seed/contacts.sql",
  verified: VERIFIED,
  updatedText: "Kontaktinfo oppdatert fra verifisert liste.",
  addedText: "Lagt til fra verifisert liste.",
});

// ---- Tsjekkia og Slovakia (seed/cz-sk-contacts.csv → seed/cz-sk.sql), ikke verifisert ----
buildContacts({
  csv: "seed/cz-sk-contacts.csv",
  sql: "seed/cz-sk.sql",
  verified: "",
  updatedText: "Kontaktinfo oppdatert fra CZ/SK-listen.",
  addedText: "Lagt til fra CZ/SK-listen (ikke verifisert).",
});

// ---- Intern kontaktliste: bare rene konsertarrangører (seed/contact-list.csv → seed/contact-list.sql) ----
buildContacts({
  csv: "seed/contact-list.csv",
  sql: "seed/contact-list.sql",
  verified: VERIFIED,
  updatedText: "Kontaktinfo oppdatert fra renset kontaktliste.",
  addedText: "Lagt til fra renset kontaktliste.",
  exact: true,
  list: true,
  reset: true,
});

// ---- Tillegg til kontaktlisten: jazz og blues i Baltikum, Slovakia og Østerrike (ikke verifisert) ----
buildContacts({
  csv: "seed/contact-list-2.csv",
  sql: "seed/contact-list-2.sql",
  verified: "",
  updatedText: "Kontaktinfo oppdatert fra tillegg til kontaktlisten.",
  addedText: "Lagt til i kontaktlisten (tillegg, ikke verifisert).",
  exact: true,
  list: true,
});

// ---- Tillegg til kontaktlisten: jazz og blues i Tyskland (ikke verifisert) ----
buildContacts({
  csv: "seed/contact-list-3.csv",
  sql: "seed/contact-list-3.sql",
  verified: "",
  updatedText: "Kontaktinfo oppdatert fra tillegg til kontaktlisten.",
  addedText: "Lagt til i kontaktlisten (tillegg, ikke verifisert).",
  exact: true,
  list: true,
});
