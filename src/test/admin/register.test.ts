// @vitest-environment node
import { describe, expect, it } from "vitest";
import { T } from "@/admin/mail-templates";
import { addBand, backdate, draftOf, loggedIn, msgOf, org, send } from "./helpers";

describe("seed og register", () => {
  it("har de 53 arrangørene fra Python-versjonen pluss 9 nye verifiserte, uten gjettede e-poster", async () => {
    const { db } = await loggedIn();
    expect(db.one<{ n: number }>("SELECT COUNT(*) AS n FROM organizers")?.n).toBe(83);
    const byCountry = db.all<{ country: string; n: number }>(
      "SELECT country, COUNT(*) AS n FROM organizers GROUP BY country ORDER BY country",
    );
    expect(byCountry.map((r) => r.country)).toEqual(
      expect.arrayContaining(["EE", "LT", "LV", "PL"]),
    );
    expect(org(db, "Satyrblues").email).toBe("");
    expect(db.all("SELECT * FROM organizers WHERE status != 'ny'")).toEqual([]);
  });

  it("seed kjøres bare én gang", async () => {
    const { c, csrf, db } = await loggedIn();
    await c.post(`/admin/arrangorer/${org(db, "Blues House").id}/slett`, { csrf, confirm: "on" });
    await c.get("/admin");
    expect(db.one<{ n: number }>("SELECT COUNT(*) AS n FROM organizers")?.n).toBe(82);
  });

  it("oversikten viser tall per land og type, kø og kvote", async () => {
    const { c, csrf, db } = await loggedIn();
    await send(c, csrf, org(db, "Blues House").id, "permission");
    const t = (await c.get("/admin")).text;
    for (const s of [
      "Polen",
      "Festival",
      "Klubb",
      "denne uken",
      "venter på svar",
      "Oppfølging",
      "e-poster igjen i dag",
    ]) {
      expect(t).toContain(s);
    }
    expect(t).toContain("<b>14</b><span>e-poster igjen i dag");
  });

  it("filtrerer på land, type, by, sjanger, status og fritekst", async () => {
    const { c, db } = await loggedIn();
    const count = (html: string): number =>
      (html.match(/href="\/admin\/arrangorer\/\d+"/g) ?? []).length;
    const ee = db.one<{ n: number }>(
      "SELECT COUNT(*) AS n FROM organizers WHERE country = 'EE'",
    )?.n;
    expect(count((await c.get("/admin/arrangorer?land=EE")).text)).toBe(ee);
    expect((await c.get("/admin/arrangorer?by=Gdynia")).text).toContain("Blues Club Gdynia");
    expect((await c.get("/admin/arrangorer?q=blueshouse")).text).toContain("Blues House");
    expect(count((await c.get("/admin/arrangorer?status=booket")).text)).toBe(0);
    db.run("UPDATE organizers SET genre = 'jazz' WHERE name = 'Blues House'");
    const g = (await c.get("/admin/arrangorer?sjanger=jazz")).text;
    expect(count(g)).toBe(1);
    expect(count((await c.get("/admin/arrangorer?type=club&land=LV")).text)).toBeGreaterThan(0);
  });

  it("legg til, rediger og slett arrangør med alle felter", async () => {
    const { c, csrf, db } = await loggedIn();
    const fields = {
      csrf,
      name: "Testklubb",
      type: "club",
      country: "NO",
      city: "Kristiansand",
      website: "https://t.no",
      email: "booking@t.no",
      contact_person: "Kari",
      language: "no",
      capacity: "250",
      genre: "blues",
      festival_date: "",
      deadline: "01.02.2027",
      notes: "Ring først",
      status: "ny",
      next_followup: "",
    };
    let r = await c.post("/admin/arrangorer/ny", fields);
    expect(r.status).toBe(303);
    const o = org(db, "Testklubb");
    expect(o).toMatchObject({
      city: "Kristiansand",
      contact_person: "Kari",
      capacity: "250",
      genre: "blues",
      deadline: "01.02.2027",
      language: "no",
    });
    r = await c.post(`/admin/arrangorer/${o.id}/rediger`, {
      ...fields,
      status: "booket",
      notes: "Booket for juli",
    });
    expect(org(db, "Testklubb").status).toBe("booket");
    const page = (await c.get(`/admin/arrangorer/${o.id}`)).text;
    expect(page).toContain("Booket for juli");
    expect(page).toContain("Status endret");
    expect((await c.post("/admin/arrangorer/ny", { ...fields, name: "" })).status).toBe(400);
    await c.post(`/admin/arrangorer/${o.id}/slett`, { csrf, confirm: "on" });
    expect(db.one("SELECT * FROM organizers WHERE name = 'Testklubb'")).toBeUndefined();
  });

  it("CSV-eksport og -import (tilbake igjen)", async () => {
    const { c, csrf, db } = await loggedIn();
    const csv = await c.get("/admin/arrangorer.csv?land=LT");
    expect(csv.headers.get("content-type")).toContain("text/csv");
    const lines = csv.raw
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r\n/);
    expect(lines[0]).toContain("booking_email");
    const lt =
      db.one<{ n: number }>("SELECT COUNT(*) AS n FROM organizers WHERE country = 'LT'")?.n ?? 0;
    expect(lines.length - 1).toBe(lt);
    db.run("DELETE FROM organizers WHERE country = 'LT'");
    const fd = new FormData();
    fd.set("csrf", csrf);
    fd.set("text", "");
    fd.set("file", new File([csv.raw], "lt.csv", { type: "text/csv" }));
    const r = await c.post("/admin/arrangorer/import", fd);
    expect(msgOf(r.location)).toContain(`Importert ${lt}`);
    expect(
      db.one<{ n: number }>("SELECT COUNT(*) AS n FROM organizers WHERE country = 'LT'")?.n,
    ).toBe(lt);
    // dubletter hoppes over
    const again = await c.post("/admin/arrangorer/import", fd);
    expect(msgOf(again.location)).toContain("Importert 0");
  });

  it("import godtar komma og gamle Python-statuser", async () => {
    const { c, csrf, db } = await loggedIn();
    await c.post("/admin/arrangorer/import", {
      csrf,
      text: 'country,type,name,city,booking_email,status\nNO,club,"Klubb, Bar",Oslo,a@b.no,spurt\nNO,festival,Fest,Bergen,,ja\n',
    });
    expect(org(db, "Klubb, Bar")).toMatchObject({
      city: "Oslo",
      status: "sendt1",
      email: "a@b.no",
    });
    expect(org(db, "Fest").status).toBe("interessert");
  });
});

describe("historikk per arrangør", () => {
  it("tidslinjen viser e-post med full tekst, svar, status og kommentarer", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Augustibluus");
    const b = String(addBand(db));
    await send(c, csrf, o.id, "permission", { lang: "et" });
    await c.post(`/admin/arrangorer/${o.id}/notat`, { csrf, text: "Ringte, la igjen beskjed." });
    await c.post(`/admin/arrangorer/${o.id}/svar`, {
      csrf,
      reply: "interessert",
      text: "Ja, send gjerne.",
    });
    await send(c, csrf, o.id, "interest", { band: b, lang: "et" });
    const t = (await c.get(`/admin/arrangorer/${o.id}`)).text;
    for (const s of [
      "1. henvendelse",
      "Svar på interesse",
      "Ringte, la igjen beskjed.",
      "Ja, send gjerne.",
      "Status endret",
      "Svart – interessert",
      "Marker som svart",
      "Legg til kommentar",
      "Testband",
      T.et.perm_subject.slice(0, 10),
    ]) {
      expect(t, s).toContain(s);
    }
    backdate(db, o.id, 1);
  });
});

describe("band", () => {
  it("flere band med bio på flere språk, perioder og bilde", async () => {
    const { c, csrf, db } = await loggedIn();
    const base = {
      csrf,
      genre: "blues",
      hometown: "Kristiansand",
      page_url: "https://nordshuffle.com/b",
      epk_url: "https://x/epk.pdf",
      youtube_urls: "https://youtu.be/a",
      periods: "juli–aug 2027",
      image_url: "https://x/b.jpg",
    };
    await c.post("/admin/band/ny", {
      ...base,
      name: "Band A",
      bio_en: "English bio",
      bio_pl: "Polskie bio",
    });
    await c.post("/admin/band/ny", { ...base, name: "Band B", bio_de: "Deutsch" });
    const rows = db.all<{ name: string; bio: string; periods: string }>(
      "SELECT * FROM bands ORDER BY name",
    );
    expect(rows.map((r) => r.name)).toEqual(["Band A", "Band B"]);
    expect(JSON.parse(rows[0]?.bio ?? "{}")).toEqual({ en: "English bio", pl: "Polskie bio" });
    expect(rows[0]?.periods).toBe("juli–aug 2027");
    const list = (await c.get("/admin/band")).text;
    expect(list).toContain("Band A");
    expect(list).toContain("Band B");
    // bio i riktig språk havner i svaret på interesse
    const o = org(db, "Suwałki Blues Festival");
    db.run("UPDATE organizers SET status = 'interessert' WHERE id = ?", o.id);
    const id = db.one<{ id: number }>("SELECT id FROM bands WHERE name = 'Band A'")?.id;
    db.run("UPDATE templates SET body = body WHERE 0"); // no-op
    await c.post(`/admin/maler/interest/pl`, {
      csrf,
      subject: "{band}",
      body: "{hilsen}\n{bio}\n{perioder}\n{avmelding}",
    });
    const d = draftOf(
      (await c.get(`/admin/arrangorer/${o.id}/henvendelse?kind=interest&lang=pl&band_id=${id}`))
        .text,
    );
    expect(d.body).toContain("Polskie bio");
    expect(d.body).toContain("juli–aug 2027");
    expect(d.subject).toBe("Band A");
  });
});

describe("maler", () => {
  it("kan redigeres, forhåndsvises og tilbakestilles", async () => {
    const { c, csrf, db } = await loggedIn();
    const page = await c.get("/admin/maler/permission/de");
    expect(page.text).toContain("Forhåndsvisning");
    expect(page.text).toContain("{arrangør}");
    let r = await c.post("/admin/maler/permission/de", {
      csrf,
      subject: "Frage",
      body: "Hallo {kontaktperson}",
    });
    expect(r.status).toBe(400);
    expect(r.text).toContain("{avmelding}");
    r = await c.post("/admin/maler/permission/de", {
      csrf,
      subject: "Kurze Frage an {arrangør}",
      body: "{hilsen}\n\nEigener Text.\n\n{signatur}\n\n{avmelding}",
    });
    expect(r.status).toBe(303);
    const o = org(db, "Blues House");
    db.run("UPDATE organizers SET language = 'de' WHERE id = ?", o.id);
    const d = draftOf(
      (await c.get(`/admin/arrangorer/${o.id}/henvendelse?kind=permission&lang=de`)).text,
    );
    expect(d.subject).toBe("Kurze Frage an Blues House");
    expect(d.body).toContain("Eigener Text.");
    expect(d.body).toContain(T.de.unsub);
    expect((await c.get("/admin/maler")).text).toContain("redigert");
    await c.post("/admin/maler/permission/de", { csrf, action: "reset", subject: "", body: "" });
    expect(db.all("SELECT * FROM templates")).toEqual([]);
  });
});

describe("ny utsendelse (veiviser)", () => {
  it("filtrerer, viser sperrer og går gjennom utkastene ett for ett", async () => {
    const { c, csrf, db } = await loggedIn();
    const list = await c.get("/admin/utsendelse?land=EE&vis=1");
    expect(list.status).toBe(200);
    const ids = db
      .all<{ id: number }>(
        "SELECT id FROM organizers WHERE country = 'EE' AND email != '' ORDER BY name LIMIT 2",
      )
      .map((r) => r.id);
    expect(list.text).toContain(`value="${ids[0]}"`);
    // GET av utkastet sender ingenting
    const first = await c.get(`/admin/utsendelse/utkast?id=${ids[0]}&id=${ids[1]}`);
    expect(first.text).toContain("1 av 2");
    expect(first.text).toContain("1. henvendelse");
    expect(db.all("SELECT * FROM outreach")).toEqual([]);
    const d = draftOf(first.text);
    const r = await c.post(`/admin/arrangorer/${ids[0]}/henvendelse`, {
      csrf,
      kind: "permission",
      lang: "et",
      band_id: "",
      template: d.template,
      queue_id: "",
      subject: d.subject,
      body: d.body,
      action: "send",
      ids: String(ids[1]),
      pos: "1",
      total: "2",
    });
    expect(r.location).toContain("/admin/utsendelse/utkast");
    const second = await c.get(r.location);
    expect(second.text).toContain("2 av 2");
    expect(db.all("SELECT * FROM outreach")).toHaveLength(1);
    // etterpå er den første sperret i lista
    expect((await c.get("/admin/utsendelse?land=EE&vis=1")).text).toContain(
      "Oppfølging tidligst 10 dager",
    );
  });

  it("foreslår riktig mal i arrangørens språk", async () => {
    const { c, db } = await loggedIn();
    const pl = org(db, "Suwałki Blues Festival");
    const t = (await c.get(`/admin/utsendelse/utkast?id=${pl.id}`)).text;
    expect(draftOf(t).body).toContain(T.pl.unsub);
    expect(draftOf(t).template).toBe("permission/pl");
  });
});
