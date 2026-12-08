// @vitest-environment node
// Den verifiserte kontaktlisten (seed/verified-contacts.csv): riktige e-poster og lenker,
// trygg oppgradering av en database som allerede er i bruk, og den interne kontaktlisten.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { handleAdmin } from "@/admin/app";
import { Db, splitSql } from "@/admin/db";
import MIGRATION_1 from "../../../migrations/0001_init.sql?raw";
import SEED_SQL from "../../../seed/seed.sql?raw";
import { Client, FakeD1, csrfOf, loggedIn, login, makeEnv, org } from "./helpers";

type Row = Record<
  "country" | "type" | "name" | "city" | "email" | "alt_email" | "website" | "facebook",
  string
>;
const lines = readFileSync("seed/verified-contacts.csv", "utf8").trim().split(/\r?\n/);
const head = (lines.shift() ?? "").split(";");
const VERIFIED: Row[] = lines.map(
  (l) => Object.fromEntries(l.split(";").map((v, i) => [head[i], v])) as Row,
);

describe("verifiserte kontakter", () => {
  it("lista har 16 kontakter med gyldige e-poster og lenker", () => {
    expect(VERIFIED).toHaveLength(16);
    for (const r of VERIFIED) {
      expect(r.email, r.name).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/);
      if (r.alt_email) expect(r.alt_email, r.name).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/);
      for (const u of [r.website, r.facebook]) if (u) expect(u, r.name).toMatch(/^https:\/\//);
      if (r.facebook) expect(r.facebook).toMatch(/^https:\/\/www\.facebook\.com\//);
    }
  });

  it("står i registeret nøyaktig som i lista", async () => {
    const { db } = await loggedIn();
    for (const r of VERIFIED) {
      const o = org(db, r.name);
      expect(o.country, r.name).toBe(r.country);
      expect(o.email, r.name).toBe(r.email);
      expect(o.alt_email, r.name).toBe(r.alt_email);
      if (r.website) expect(o.website, r.name).toBe(r.website);
      expect(o.facebook, r.name).toBe(r.facebook);
      expect(o.verified, r.name).toBe("2026-12-08");
    }
    expect(org(db, "Warta River Blues Festival").website).toBe(""); // ingen nettside oppgitt, ingen gjetting
    expect(org(db, "Bluesfestival Baden").language).toBe("de");
    expect(org(db, "Blues Estonia").language).toBe("et");
  });

  it("oppgraderer en database i bruk uten å røre status, historikk eller kommentarer", async () => {
    const d1 = new FakeD1();
    await new Db(d1).batch([
      ...splitSql(MIGRATION_1),
      ...splitSql(SEED_SQL),
      "INSERT INTO admin_meta (key, value) VALUES ('schema', '1')",
    ]);
    d1.run(
      "UPDATE organizers SET status = 'sendt1', notes = 'Ringt i mai' WHERE name = 'Suwałki Blues Festival'",
    );
    d1.run("UPDATE organizers SET status = 'avmeldt' WHERE name = 'Toruń Blues Meeting'");
    const env = await makeEnv();
    env.DB = d1;
    const c = new Client(env);
    expect((await login(c)).location).toBe("/admin");
    const suw = org(d1, "Suwałki Blues Festival");
    expect(suw).toMatchObject({
      status: "sendt1",
      notes: "Ringt i mai",
      email: "festival@suwalkiblues.com",
      alt_email: "bogdan.topolski@soksuwalki.eu",
      facebook: "https://www.facebook.com/sbfest",
    });
    expect(org(d1, "Toruń Blues Meeting")).toMatchObject({
      status: "avmeldt",
      email: "blues@umk.pl",
    });
    expect(org(d1, "Rawa Blues Festival").website).toBe("https://rawablues.com/");
    expect(d1.one<{ n: number }>("SELECT COUNT(*) AS n FROM organizers")?.n).toBe(71);
    const ev = d1.all<{ text: string }>("SELECT text FROM events WHERE organizer_id = ?", suw.id);
    expect(ev.map((e) => e.text)).toContain("Kontaktinfo oppdatert fra verifisert liste.");
    // kjøres bare én gang
    await c.get("/admin");
    expect(
      d1.one<{ value: string }>("SELECT value FROM admin_meta WHERE key = 'schema'")?.value,
    ).toBe("3");
    expect(
      d1.all("SELECT * FROM events WHERE organizer_id = ? AND text LIKE 'Kontaktinfo%'", suw.id),
    ).toHaveLength(1);
  });

  it("e-postadressen kontaktet før byttet teller fortsatt for pausen", async () => {
    const { c, db } = await loggedIn();
    const o = org(db, "Toruń Blues Meeting");
    expect((await c.get(`/admin/arrangorer/${o.id}/henvendelse`)).text).toContain("blues@umk.pl");
  });
});

describe("intern kontaktliste", () => {
  it("grupperer Polen, Baltikum og DACH med e-post, alternativ, nettside og Facebook", async () => {
    const { c } = await loggedIn();
    const r = await c.get("/admin/kontakter");
    expect(r.status).toBe(200);
    const t = r.text;
    for (const s of ["Polen", "Baltikum", "Tyskland, Østerrike og Sveits", "Kontaktliste"])
      expect(t).toContain(s);
    for (const v of VERIFIED) {
      expect(t, v.name).toContain(v.email);
      if (v.alt_email) expect(t, v.name).toContain(v.alt_email);
      if (v.facebook) expect(t, v.name).toContain(`href="${v.facebook}"`);
      if (v.website) expect(t, v.name).toContain(`href="${v.website}"`);
    }
    expect(t).not.toContain("mailto:"); // e-post går alltid via skjemaet med reglene
    expect(t).toContain("Skriv e-post (med reglene)");
    expect(t.indexOf("Blues Club Gdynia")).toBeLessThan(t.indexOf("Bluesfestival Baden"));
    expect(t.indexOf("R&amp;B Blues Festival")).toBeLessThan(t.indexOf("Bluesfestival Baden"));
  });

  it("viser Tsjekkia og Slovakia som egen gruppe, ikke verifisert", async () => {
    const { c, db } = await loggedIn();
    const t = (await c.get("/admin/kontakter")).text;
    expect(t).toContain("Tsjekkia og Slovakia");
    for (const [name, email] of [
      ["Blues Alive", "info@bluesalive.cz"],
      ["Club Blues Bahnhof", "tomasjungvirt@gmail.com"],
      ["Slovenská bluesová spoločnosť", "jayp@centrum.sk"],
    ] as const) {
      expect(t, name).toContain(email);
      expect(t.indexOf(name), name).toBeGreaterThan(t.indexOf("Tsjekkia og Slovakia"));
    }
    expect(t).toContain('href="https://facebook.com/BluesAliveFestival/"');
    const rows = db.all<{ verified: string; country: string }>(
      "SELECT verified, country FROM organizers WHERE country IN ('CZ', 'SK')",
    );
    expect(rows).toHaveLength(9);
    expect(rows.every((r) => r.verified === "")).toBe(true);
    expect(org(db, "Blues Alive").language).toBe("en");
  });

  it("kan vise bare verifiserte", async () => {
    const { c } = await loggedIn();
    const t = (await c.get("/admin/kontakter?verifisert=1")).text;
    expect((t.match(/class="contact"/g) ?? []).length).toBe(16);
    expect(t).not.toContain("Satyrblues");
  });

  it("krever innlogging", async () => {
    const c = new Client(await makeEnv());
    expect((await c.get("/admin/kontakter")).location).toContain("/admin/login");
    expect(
      (
        await handleAdmin(new Request("https://nordshuffle.com/admin/kontakter"), {
          DB: new FakeD1(),
        })
      ).status,
    ).toBe(303);
  });
});

describe("nye felt i registeret", () => {
  it("alternativ e-post og Facebook kan redigeres, søkes på og eksporteres", async () => {
    const { c, csrf, db } = await loggedIn();
    const fields = {
      csrf,
      name: "Testfest",
      type: "annet",
      country: "AT",
      city: "Wien",
      website: "https://t.at",
      email: "a@t.at",
      alt_email: "B@T.AT",
      facebook: "https://www.facebook.com/testfest",
      contact_person: "",
      language: "",
      capacity: "",
      genre: "",
      festival_date: "",
      deadline: "",
      notes: "",
      status: "ny",
      next_followup: "",
    };
    expect((await c.post("/admin/arrangorer/ny", fields)).status).toBe(303);
    const o = org(db, "Testfest");
    expect(o).toMatchObject({
      alt_email: "b@t.at",
      facebook: "https://www.facebook.com/testfest",
      type: "annet",
      language: "de",
    });
    const page = (await c.get(`/admin/arrangorer/${o.id}`)).text;
    expect(page).toContain("Annet (forening, band)");
    expect(page).toContain('href="https://www.facebook.com/testfest"');
    expect((await c.get("/admin/arrangorer?q=b@t.at")).text).toContain("Testfest");
    const csv = (await c.get("/admin/arrangorer.csv?land=AT")).raw;
    expect(csv.split("\r\n")[0]).toContain("alt_email;facebook");
    expect(csv).toContain("b@t.at;https://www.facebook.com/testfest");
  });

  it("lenker som ikke er http(s) blir ikke klikkbare", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Satyrblues");
    db.run("UPDATE organizers SET facebook = 'javascript:alert(1)' WHERE id = ?", o.id);
    const t = (await c.get(`/admin/arrangorer/${o.id}`)).text;
    expect(t).not.toContain('href="javascript:');
    expect(csrfOf(t)).toBe(csrf);
  });
});
