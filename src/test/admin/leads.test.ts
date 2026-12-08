// @vitest-environment node
// Arrangørskjemaet på /join (alle språk) → /admin/henvendelser → arrangørregisteret.
import { describe, expect, it } from "vitest";
import { handlePublic } from "@/admin/public";
import { Db, ensureSchema } from "@/admin/db";
import { normalizeWeb, validateLead } from "@/lib/organizer-lead";
import { Client, loggedIn, makeEnv, unescape } from "./helpers";

const dec = (s: string): string => decodeURIComponent(s.replace(/\+/g, " "));

function leadForm(extra: Record<string, string> = {}): FormData {
  const fd = new FormData();
  const v: Record<string, string> = {
    lang: "pl",
    orgName: "Klub Bluesowy Łódź",
    city: "Łódź",
    country: "PL",
    type: "club",
    web: "facebook.com/klubbluesowy",
    email: "Booking@Klub.PL",
    contactName: "Marta",
    message: "Szukamy zespołu na marzec, scena 4 × 3 m.",
    ...extra,
  };
  for (const [k, x] of Object.entries(v)) fd.set(k, x);
  return fd;
}

async function send(
  env: Record<string, unknown>,
  fd: FormData,
  ip = "198.51.100.20",
  origin = "https://www.nordshuffle.com",
) {
  const res = await handlePublic(
    new Request("https://www.nordshuffle.com/api/arrangor", {
      method: "POST",
      body: fd,
      headers: { "cf-connecting-ip": ip, origin },
    }),
    env,
  );
  return {
    status: res.status,
    data: (await res.json()) as { ok?: boolean; id?: number; errors?: Record<string, string> },
  };
}

describe("arrangørskjemaet", () => {
  it("validerer felt og godtar Facebook-lenker uten https", () => {
    expect(normalizeWeb("facebook.com/klubb")).toBe("https://facebook.com/klubb");
    expect(normalizeWeb("ikke en lenke")).toBe("");
    const e = validateLead(
      leadForm({ orgName: "", email: "nei", web: "bare tekst", type: "bar", country: "XX" }),
    );
    expect(e).toEqual({
      orgName: "required",
      email: "email",
      web: "url",
      type: "required",
      country: "required",
    });
    expect(validateLead(leadForm({ message: "", contactName: "" }))).toEqual({});
  });

  it("lagrer henvendelsen og viser den i admin", async () => {
    const { c, db, env } = await loggedIn();
    const r = await send(env, leadForm());
    expect(r).toMatchObject({ status: 200, data: { ok: true } });
    expect(db.one("SELECT * FROM organizer_leads")).toMatchObject({
      org_name: "Klub Bluesowy Łódź",
      country: "PL",
      type: "club",
      web: "https://facebook.com/klubbluesowy",
      email: "booking@klub.pl",
      lang: "pl",
      status: "ny",
    });
    const list = await c.get("/admin/henvendelser");
    expect(list.text).toContain("Klub Bluesowy Łódź");
    const page = await c.get(`/admin/henvendelser/${r.data.id}`);
    expect(unescape(page.text)).toContain("Szukamy zespołu na marzec, scena 4 × 3 m.");
    expect(page.text).toContain("språkversjon: Polsk");
    expect(page.text).toContain("Legg i arrangørregisteret");
  });

  it("legger arrangøren i registeret med melding i historikken", async () => {
    const { c, csrf, db, env } = await loggedIn();
    const { data } = await send(env, leadForm());
    const r = await c.post(`/admin/henvendelser/${data.id}/registrer`, { csrf });
    const oid = Number(/\/arrangorer\/(\d+)/.exec(r.location)?.[1]);
    expect(oid).toBeGreaterThan(0);
    expect(db.one("SELECT * FROM organizers WHERE id = ?", oid)).toMatchObject({
      name: "Klub Bluesowy Łódź",
      country: "PL",
      type: "club",
      facebook: "https://facebook.com/klubbluesowy",
      website: "",
      email: "booking@klub.pl",
      contact_person: "Marta",
      language: "pl",
      status: "interessert",
    });
    expect(db.one("SELECT organizer_id FROM organizer_leads")?.["organizer_id"]).toBe(oid);
    expect(
      db.all<{ text: string }>("SELECT text FROM events WHERE organizer_id = ?", oid)[0]?.text,
    ).toContain("arrangørskjemaet");
    // En ny henvendelse fra samme e-post foreslår den eksisterende arrangøren i stedet for å lage en ny.
    const again = await send(env, leadForm(), "198.51.100.21");
    const p2 = await c.get(`/admin/henvendelser/${again.data.id}`);
    expect(p2.text).toContain("Det finnes allerede en arrangør med denne e-posten.");
    const koble = await c.post(`/admin/henvendelser/${again.data.id}/koble`, {
      csrf,
      organizer_id: String(oid),
    });
    expect(dec(koble.location)).toContain("Koblet");
    expect(
      db.one("SELECT COUNT(*) AS n FROM organizers WHERE email = 'booking@klub.pl'")?.["n"],
    ).toBe(1);
  });

  it("status, notater og sletting", async () => {
    const { c, csrf, db, env } = await loggedIn();
    const { data } = await send(env, leadForm());
    await c.post(`/admin/henvendelser/${data.id}/status`, {
      csrf,
      status: "dialog",
      notes: "Ringte 8. des.",
    });
    expect(db.one("SELECT status, notes FROM organizer_leads")).toEqual({
      status: "dialog",
      notes: "Ringte 8. des.",
    });
    await c.post(`/admin/henvendelser/${data.id}/slett`, { csrf, confirm: "on" });
    expect(db.one("SELECT COUNT(*) AS n FROM organizer_leads")?.["n"]).toBe(0);
  });

  it("avviser feil, andre nettsteder, roboter og for mange på kort tid, og krever innlogging i admin", async () => {
    const env = await makeEnv();
    await ensureSchema(new Db(env.DB));
    const bad = await send(env, leadForm({ email: "" }));
    expect(bad.status).toBe(422);
    expect(bad.data.errors).toEqual({ email: "required" });
    expect((await send(env, leadForm(), "1.2.3.4", "https://evil.example")).status).toBe(403);
    expect((await send(env, leadForm({ website: "x" }))).data.ok).toBe(true);
    expect(env.DB.one("SELECT COUNT(*) AS n FROM organizer_leads")?.["n"]).toBe(0);
    for (let i = 0; i < 5; i++)
      expect((await send(env, leadForm(), "192.0.2.50")).status).toBe(200);
    expect((await send(env, leadForm(), "192.0.2.50")).status).toBe(429);
    expect(env.DB.one("SELECT lang FROM organizer_leads")?.["lang"]).toBe("pl");
    expect((await new Client(env).get("/admin/henvendelser")).location).toBe("/admin/login");
  });
});
