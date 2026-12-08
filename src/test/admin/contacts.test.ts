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
// Den rensede kontaktlisten (seed/contact-list.csv): bare rene konsertarrangører.
const listLines = readFileSync("seed/contact-list.csv", "utf8").trim().split(/\r?\n/);
const listHead = (listLines.shift() ?? "").split(";");
const LIST: Row[] = listLines.map(
  (l) => Object.fromEntries(l.split(";").map((v, i) => [listHead[i], v])) as Row,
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

  it("den rensede lista har 20 konsertarrangører med gyldige e-poster og lenker", () => {
    expect(LIST).toHaveLength(20);
    for (const r of LIST) {
      expect(r.email, r.name).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/);
      if (r.alt_email) expect(r.alt_email, r.name).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/);
      if (r.website) expect(r.website, r.name).toMatch(/^https?:\/\//);
    }
  });

  it("står i registeret nøyaktig som i den rensede lista", async () => {
    const { db } = await loggedIn();
    for (const r of LIST) {
      const o = org(db, r.name);
      expect(o.country, r.name).toBe(r.country);
      expect(o.email, r.name).toBe(r.email);
      expect(o.alt_email, r.name).toBe(r.alt_email);
      expect(o.website, r.name).toBe(r.website);
      expect(o.verified, r.name).toBe("2026-12-08");
      expect(o.in_list, r.name).toBe("1");
    }
    // alternative adresser og lenker som ikke står i den rensede lista er fjernet
    expect(org(db, "Blues Alive").alt_email).toBe("");
    expect(org(db, "Rawa Blues Festival").alt_email).toBe("");
    expect(org(db, "Las, Woda & Blues").website).toBe("");
    // Facebook står ikke i lista og beholdes
    expect(org(db, "Blues Club Gdynia").facebook).toBe("https://www.facebook.com/BluesClubGdynia/");
    for (const n of ["Latvian Blues Band", "Blues Estonia", "Česká bluesová unie", "Slovak Blues"])
      expect(org(db, n).in_list, n).toBe("");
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
      alt_email: "",
      facebook: "https://www.facebook.com/sbfest",
    });
    expect(org(d1, "Toruń Blues Meeting")).toMatchObject({
      status: "avmeldt",
      email: "blues@umk.pl",
    });
    expect(org(d1, "Rawa Blues Festival").website).toBe("https://rawablues.com/");
    expect(d1.one<{ n: number }>("SELECT COUNT(*) AS n FROM organizers")?.n).toBe(83);
    const ev = d1.all<{ text: string }>("SELECT text FROM events WHERE organizer_id = ?", suw.id);
    expect(ev.map((e) => e.text)).toContain("Kontaktinfo oppdatert fra verifisert liste.");
    // kjøres bare én gang
    await c.get("/admin");
    expect(
      d1.one<{ value: string }>("SELECT value FROM admin_meta WHERE key = 'schema'")?.value,
    ).toBe("5");
    expect(
      d1.all(
        "SELECT * FROM events WHERE organizer_id = ? AND text LIKE 'Kontaktinfo oppdatert fra verifisert%'",
        suw.id,
      ),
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
    for (const v of LIST) {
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

  it("viser Tsjekkia og Slovakia som egen gruppe", async () => {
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
    for (const n of ["Česká bluesová unie", "Slovak Blues<", "info@slovakblues.com"])
      expect(t).not.toContain(n);
    expect(org(db, "Blues Alive").language).toBe("en");
  });

  it("viser bare konsertarrangørene, og hele registeret på forespørsel", async () => {
    const { c } = await loggedIn();
    const t = (await c.get("/admin/kontakter")).text;
    expect((t.match(/class="contact"/g) ?? []).length).toBe(34);
    for (const n of ["Satyrblues", "Latvian Blues Band", "Blues Estonia"])
      expect(t).not.toContain(n);
    expect(t).toContain("Vis hele registeret");
    const all = (await c.get("/admin/kontakter?alle=1")).text;
    expect((all.match(/class="contact"/g) ?? []).length).toBe(83);
    expect(all).toContain("Latvian Blues Band");
    expect(all).toContain("Bare kontaktlisten");
  });

  it("kan tas inn i og ut av kontaktlisten fra skjemaet", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Latvian Blues Band");
    const form = (await c.get(`/admin/arrangorer/${o.id}/rediger`)).raw;
    expect(form).toContain('name="in_list"');
    const fields: Record<string, string> = { csrf };
    for (const k of [
      "country",
      "type",
      "name",
      "city",
      "website",
      "email",
      "alt_email",
      "facebook",
      "contact_person",
      "language",
      "capacity",
      "genre",
      "festival_date",
      "deadline",
      "status",
      "notes",
      "next_followup",
    ])
      fields[k] = String((o as unknown as Record<string, unknown>)[k] ?? "");
    await c.post(`/admin/arrangorer/${o.id}/rediger`, { ...fields, in_list: "1" });
    expect(org(db, "Latvian Blues Band").in_list).toBe("1");
    await c.post(`/admin/arrangorer/${o.id}/rediger`, fields);
    expect(org(db, "Latvian Blues Band").in_list).toBe("");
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
