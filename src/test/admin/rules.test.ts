// @vitest-environment node
// Reglene for utsendelser: første kontakt = tillatelsesforespørsel, maks 15/dag, 30 dagers pause
// (også per e-postadresse), maks 1 oppfølging etter 10+ dager, avmeldte hoppes over, kø.
import { describe, expect, it } from "vitest";
import { T } from "@/admin/mail-templates";
import { addBand, backdate, draftOf, loggedIn, org, send } from "./helpers";

describe("første kontakt er alltid tillatelsesforespørsel", () => {
  it("svar på interesse er sperret til arrangøren har svart interessert (Polen)", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Suwałki Blues Festival");
    const b = String(addBand(db));
    const r = await c.get(
      `/admin/arrangorer/${o.id}/henvendelse?kind=interest&band_id=${b}&lang=pl`,
    );
    expect(r.text).toContain("PKE art. 398");
    expect(r.text).toMatch(/value="send" disabled/);
    expect((await send(c, csrf, o.id, "interest", { band: b, lang: "pl" })).status).toBe(400);
    expect(db.all("SELECT * FROM outreach")).toEqual([]);
  });

  it("gjelder også utenfor Polen", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Blues House");
    const b = String(addBand(db));
    expect((await send(c, csrf, o.id, "interest", { band: b, lang: "en" })).status).toBe(400);
  });

  it("tillatelse → interessert → svar på interesse", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Suwałki Blues Festival");
    const b = String(addBand(db));
    const r = await send(c, csrf, o.id, "permission", { lang: "pl" });
    expect(r.status).toBe(303);
    expect(org(db, "Suwałki Blues Festival").status).toBe("sendt1");
    expect((await send(c, csrf, o.id, "interest", { band: b, lang: "pl" })).status).toBe(400);
    await c.post(`/admin/arrangorer/${o.id}/svar`, {
      csrf,
      reply: "interessert",
      text: "Tak, proszę!",
    });
    expect(org(db, "Suwałki Blues Festival").status).toBe("interessert");
    expect((await send(c, csrf, o.id, "interest", { band: b, lang: "pl" })).status).toBe(303); // også innen 30 dager
    const mails = db.all<{ kind: string; status: string; provider: string; body: string }>(
      "SELECT * FROM outreach ORDER BY id",
    );
    expect(mails.map((m) => m.kind)).toEqual(["permission", "interest"]);
    expect(mails.every((m) => m.status === "manual" && m.provider === "manuell")).toBe(true);
    expect(mails[1]?.body).toContain("Dziękuję za zgodę");
  });
});

describe("pauser og oppfølging", () => {
  it("30 dagers pause per arrangør", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Blues House");
    expect((await send(c, csrf, o.id, "permission")).status).toBe(303);
    db.run("UPDATE organizers SET status = 'ny' WHERE id = ?", o.id);
    const r = await send(c, csrf, o.id, "permission");
    expect(r.status).toBe(400);
    expect(r.text).toContain("30 dagers pause");
    backdate(db, o.id, 31);
    expect((await send(c, csrf, o.id, "permission")).status).toBe(303);
  });

  it("30 dagers pause per e-postadresse", async () => {
    const { c, csrf, db } = await loggedIn();
    const a = org(db, "Gdynia Blues Festival");
    const b = org(db, "Blues Club Gdynia");
    expect(a.email).toBe(b.email);
    expect((await send(c, csrf, a.id, "permission", { lang: "pl" })).status).toBe(303);
    const r = await send(c, csrf, b.id, "permission", { lang: "pl" });
    expect(r.status).toBe(400);
    expect(r.text).toContain("per e-postadresse");
  });

  it("maks én oppfølging, tidligst etter 10 dager", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Augustibluus");
    expect((await c.get(`/admin/arrangorer/${o.id}/henvendelse?kind=followup`)).text).toContain(
      "ingen 1. henvendelse",
    );
    await send(c, csrf, o.id, "permission", { lang: "et" });
    let r = await send(c, csrf, o.id, "followup", { lang: "et" });
    expect(r.status).toBe(400);
    expect(r.text).toContain("tidligst 10 dager");
    backdate(db, o.id, 10.5);
    r = await send(c, csrf, o.id, "followup", { lang: "et" });
    expect(r.status).toBe(303);
    expect(org(db, "Augustibluus").status).toBe("oppfolging");
    const fu = db.one<{ subject: string; body: string }>(
      "SELECT subject, body FROM outreach WHERE kind = 'followup'",
    );
    expect(fu?.subject.startsWith("Re: ")).toBe(true);
    expect(fu?.body).toContain("Tuletan viisakalt");
    backdate(db, o.id, 12);
    db.run("UPDATE organizers SET status = 'sendt1' WHERE id = ?", o.id);
    r = await send(c, csrf, o.id, "followup", { lang: "et" });
    expect(r.status).toBe(400);
    expect(r.text).toContain("Maks én oppfølging");
  });

  it("ingen oppfølging etter svar", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Augustibluus");
    await send(c, csrf, o.id, "permission", { lang: "et" });
    backdate(db, o.id, 11);
    await c.post(`/admin/arrangorer/${o.id}/svar`, { csrf, reply: "svar", text: "" });
    expect((await c.get(`/admin/arrangorer/${o.id}/henvendelse?kind=followup`)).text).toContain(
      "allerede svart",
    );
  });
});

describe("dagskvote", () => {
  it("maks 15 per dag, og nr. 16 kan legges i kø", async () => {
    const { c, csrf, db } = await loggedIn();
    const ids = db
      .all<{ id: number }>(
        "SELECT MIN(id) AS id FROM organizers WHERE email != '' GROUP BY email ORDER BY MIN(id) LIMIT 16",
      )
      .map((r) => r.id);
    expect(ids).toHaveLength(16);
    for (const id of ids.slice(0, 15))
      expect((await send(c, csrf, id, "permission")).status).toBe(303);
    const last = ids[15] as number;
    const r = await send(c, csrf, last, "permission");
    expect(r.status).toBe(400);
    expect(r.text).toContain("Dagens kvote");
    expect(r.text).not.toMatch(/value="queue" disabled/);
    const q = await send(c, csrf, last, "permission", { action: "queue" });
    expect(q.status).toBe(303);
    const queued = db.one<{ status: string; scheduled_for: string }>(
      "SELECT * FROM outreach WHERE organizer_id = ?",
      last,
    );
    expect(queued?.status).toBe("queued");
    expect((queued?.scheduled_for ?? "") > new Date().toISOString().slice(0, 10)).toBe(true);
    expect(
      db.one<{ n: number }>("SELECT COUNT(*) AS n FROM outreach WHERE status = 'manual'")?.n,
    ).toBe(15);
    expect((await c.get("/admin")).text).toContain("<b>0</b><span>e-poster igjen i dag");
  });

  it("dagskvoten kan settes lavere, aldri høyere enn 15", async () => {
    const { c, csrf, db } = await loggedIn();
    const page = await c.get("/admin/innstillinger");
    const form = {
      csrf,
      mail_from_name: "K",
      mail_from: "post@example.com",
      signature: "K",
      daily_limit: "2",
    };
    expect((await c.post("/admin/innstillinger", form)).status).toBe(303);
    expect(page.status).toBe(200);
    const r = await c.post("/admin/innstillinger", { ...form, daily_limit: "40" });
    expect(r.location).toContain("err=");
    const ids = db
      .all<{ id: number }>(
        "SELECT MIN(id) AS id FROM organizers WHERE email != '' GROUP BY email LIMIT 3",
      )
      .map((x) => x.id);
    expect((await send(c, csrf, ids[0] as number, "permission")).status).toBe(303);
    expect((await send(c, csrf, ids[1] as number, "permission")).status).toBe(303);
    expect((await send(c, csrf, ids[2] as number, "permission")).status).toBe(400);
  });
});

describe("kø", () => {
  it("e-post i kø kan åpnes, registreres og fjernes fra køen", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Blues House");
    expect((await send(c, csrf, o.id, "permission", { action: "queue" })).status).toBe(303);
    const x = db.one<{ id: number; language: string }>(
      "SELECT id, language FROM outreach WHERE status = 'queued'",
    );
    expect((await c.get("/admin/utsendelser")).text).toContain("Åpne");
    // ny e-post til samme arrangør er sperret mens den ligger i kø
    expect((await c.get(`/admin/arrangorer/${o.id}/henvendelse?kind=permission`)).text).toContain(
      "allerede en e-post i kø",
    );
    const page = await c.get(`/admin/arrangorer/${o.id}/henvendelse?ko=${x?.id}`);
    const d = draftOf(page.text);
    const r = await c.post(`/admin/arrangorer/${o.id}/henvendelse`, {
      csrf,
      kind: "permission",
      lang: String(x?.language),
      band_id: "",
      template: d.template,
      queue_id: String(x?.id),
      subject: d.subject,
      body: d.body,
      action: "send",
    });
    expect(r.status).toBe(303);
    expect(db.all("SELECT * FROM outreach WHERE status = 'queued'")).toEqual([]);
    expect(db.all("SELECT * FROM outreach WHERE status = 'manual'")).toHaveLength(1);
  });
});

describe("avmelding", () => {
  it("avmeldte kontaktes aldri igjen, heller ikke etter sletting og ny import", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Blues House");
    await send(c, csrf, o.id, "permission");
    await c.post(`/admin/arrangorer/${o.id}/svar`, { csrf, reply: "avmeld", text: "" });
    expect(org(db, "Blues House").status).toBe("avmeldt");
    backdate(db, o.id, 60);
    let r = await send(c, csrf, o.id, "permission");
    expect(r.status).toBe(400);
    expect(r.text).toContain("avmeldt");
    await c.post(`/admin/arrangorer/${o.id}/slett`, { csrf, confirm: "on" });
    await c.post("/admin/arrangorer/import", {
      csrf,
      text: "country;type;name;city;website;booking_email\nLV;club;Blues House;Rīga;;info@blueshouse.lv\n",
    });
    r = await send(c, csrf, org(db, "Blues House").id, "permission");
    expect(r.status).toBe(400);
    expect(r.text).toContain("avmeldingslisten");
  });

  it("nei og manglende e-post sperrer", async () => {
    const { c, csrf, db } = await loggedIn();
    expect(
      (await c.get(`/admin/arrangorer/${org(db, "Rawa Blues Festival").id}/henvendelse`)).text,
    ).toContain("ingen e-postadresse");
    const o = org(db, "Bluesonalia");
    await c.post(`/admin/arrangorer/${o.id}/svar`, { csrf, reply: "nei", text: "" });
    expect((await c.get(`/admin/arrangorer/${o.id}/henvendelse?kind=permission`)).text).toContain(
      "svart nei",
    );
  });
});

describe("teksten", () => {
  it("sperrer tomme felt, manglende avmelding, for langt emne og ukjente variabler", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Blues House");
    const unsub = T.en.unsub;
    const base = {
      csrf,
      kind: "permission",
      lang: "en",
      band_id: "",
      template: "permission/en",
      queue_id: "",
      action: "send",
    };
    let r = await c.post(`/admin/arrangorer/${o.id}/henvendelse`, {
      ...base,
      subject: "Hei",
      body: `Hei [[SKRIV]]\n\n${unsub}`,
    });
    expect(r.status).toBe(400);
    expect(r.text).toContain("Fyll ut");
    r = await c.post(`/admin/arrangorer/${o.id}/henvendelse`, {
      ...base,
      subject: "Hei",
      body: "Uten avmelding",
    });
    expect(r.text).toContain("Avmeldingslinjen mangler");
    r = await c.post(`/admin/arrangorer/${o.id}/henvendelse`, {
      ...base,
      subject: "x".repeat(51),
      body: `ok\n${unsub}`,
    });
    expect(r.text).toContain("Maks 50");
    r = await c.post(`/admin/arrangorer/${o.id}/henvendelse`, {
      ...base,
      subject: "Hei",
      body: `Hei {arrangor}\n${unsub}`,
    });
    expect(r.text).toContain("Ukjent variabel");
    expect(db.all("SELECT * FROM outreach")).toEqual([]);
  });

  it("den redigerte teksten er den som lagres", async () => {
    const { c, csrf, db } = await loggedIn();
    const o = org(db, "Blues House");
    const body = `Hello,\n\nMy own words.\n\n${T.en.unsub}`;
    const r = await c.post(`/admin/arrangorer/${o.id}/henvendelse`, {
      csrf,
      kind: "permission",
      lang: "en",
      band_id: "",
      template: "permission/en",
      queue_id: "",
      action: "send",
      subject: "My subject",
      body,
    });
    expect(r.status).toBe(303);
    const x = db.one<{ subject: string; body: string; to_email: string }>("SELECT * FROM outreach");
    expect(x).toMatchObject({ subject: "My subject", body, to_email: "info@blueshouse.lv" });
  });

  it("GET sender aldri noe, og kopier-modus åpner aldri SMTP", async () => {
    const { c, db } = await loggedIn();
    const o = org(db, "Blues House");
    const page = await c.get(`/admin/arrangorer/${o.id}/henvendelse`);
    expect(page.text).toContain("Kopier tekst");
    expect(page.text).toContain("Åpne i e-postprogram");
    expect(page.text).toContain("Registrer som sendt");
    expect(db.all("SELECT * FROM outreach")).toEqual([]);
  });
});
