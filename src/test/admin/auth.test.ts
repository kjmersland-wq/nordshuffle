// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handleAdmin } from "@/admin/app";
import { hashPassword, verifyPassword } from "@/admin/security";
import { Client, msgOf, EMAIL, PASSWORD, csrfOf, loggedIn, login, makeEnv } from "./helpers";

describe("passord-hash", () => {
  it("PBKDF2-hash verifiseres, feil passord avvises", async () => {
    const h = await hashPassword("et-langt-passord-123", 1000);
    expect(h.startsWith("pbkdf2_sha256$1000$")).toBe(true);
    expect(await verifyPassword("et-langt-passord-123", h)).toBe(true);
    expect(await verifyPassword("feil", h)).toBe(false);
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "tull$1$2$3")).toBe(false);
  });
});

describe("innlogging", () => {
  it("riktig e-post og passord gir sikker session-cookie", async () => {
    const env = await makeEnv();
    const c = new Client(env);
    const page = await c.get("/admin/login");
    expect(page.status).toBe(200);
    expect(page.headers.get("x-robots-tag")).toContain("noindex");
    expect(page.text).toContain('name="robots" content="noindex');
    const r = await c.post("/admin/login", {
      email: EMAIL.toUpperCase(),
      password: PASSWORD,
      csrf: csrfOf(page.text),
    });
    expect(r.status).toBe(303);
    expect(r.location).toBe("/admin");
    const set = r.headers.getSetCookie().find((x) => x.startsWith("ns_admin="));
    expect(set).toBeDefined();
    for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/admin"])
      expect(set).toContain(flag);
    const home = await c.get("/admin");
    expect(home.status).toBe(200);
    expect(home.text).toContain("Oversikt");
    expect(home.headers.get("cache-control")).toContain("no-store");
    expect(home.headers.get("x-frame-options")).toBe("DENY");
  });

  it("feil passord eller feil e-post slipper ikke inn", async () => {
    const c = new Client(await makeEnv());
    let r = await login(c, EMAIL, "feil-passord-123");
    expect(r.location).toContain("/admin/login");
    expect((await c.get("/admin")).location).toContain("/admin/login");
    r = await login(c, "noen@example.com", PASSWORD);
    expect(r.location).toContain("/admin/login");
    expect((await c.get("/admin")).location).toContain("/admin/login");
  });

  it("rate limit: 5 feil per IP i 15 minutter, også riktig passord avvises", async () => {
    const env = await makeEnv();
    const c = new Client(env);
    for (let i = 0; i < 5; i++) await login(c, EMAIL, `feil-${i}-passord`);
    const r = await login(c);
    expect(msgOf(r.location)).toContain("For mange forsøk");
    expect((await c.get("/admin")).location).toContain("/admin/login");
    // en annen IP er ikke sperret
    const other = new Client(env, "198.51.100.9");
    expect((await login(other)).location).toBe("/admin");
    // etter vinduet slipper man inn igjen
    env.DB.run("UPDATE login_attempts SET at = datetime(at, '-16 minutes')");
    expect((await login(c)).location).toBe("/admin");
  });

  it("innlogging uten CSRF-token avvises", async () => {
    const c = new Client(await makeEnv());
    await c.get("/admin/login");
    const r = await c.post("/admin/login", { email: EMAIL, password: PASSWORD, csrf: "feil" });
    expect(r.status).toBe(403);
    expect((await c.get("/admin")).location).toContain("/admin/login");
  });

  it("skjemaer krever CSRF-token", async () => {
    const { c, db } = await loggedIn();
    const r = await c.post("/admin/arrangorer/ny", {
      csrf: "feil",
      name: "Hacker",
      country: "PL",
      type: "club",
    });
    expect(r.status).toBe(403);
    expect(db.one("SELECT * FROM organizers WHERE name = 'Hacker'")).toBeUndefined();
  });

  it("utlogging sletter sesjonen", async () => {
    const { c, csrf } = await loggedIn();
    const r = await c.post("/admin/logout", { csrf });
    expect(r.location).toContain("/admin/login");
    expect((await c.get("/admin/arrangorer")).location).toContain("/admin/login");
  });

  it("forfalsket cookie avvises", async () => {
    const env = await makeEnv();
    const c = new Client(env);
    c.cookies.set("ns_admin", "eyJlIjoiYWRtaW5AZXhhbXBsZS5jb20ifQ.AAAA");
    expect((await c.get("/admin")).location).toContain("/admin/login");
  });

  it("alle sider krever innlogging", async () => {
    const c = new Client(await makeEnv());
    for (const p of [
      "/admin",
      "/admin/arrangorer",
      "/admin/arrangorer.csv",
      "/admin/band",
      "/admin/maler",
      "/admin/utsendelse",
      "/admin/innstillinger",
      "/admin/arrangorer/1",
    ]) {
      const r = await c.get(p);
      expect(r.status, p).toBe(303);
      expect(r.location, p).toContain("/admin/login");
    }
  });

  it("uten ADMIN_PASSWORD_HASH kan ingen logge inn", async () => {
    const env = await makeEnv({ ADMIN_PASSWORD_HASH: "" });
    const c = new Client(env);
    const page = await c.get("/admin/login");
    expect(page.text).toContain("ADMIN_PASSWORD_HASH");
    const r = await c.post("/admin/login", {
      email: EMAIL,
      password: PASSWORD,
      csrf: csrfOf(page.text),
    });
    expect((await c.get("/admin")).location).toContain("/admin/login");
    expect(r.location).toContain("/admin/login");
  });

  it("uten D1-binding vises en tydelig feil, ikke en krasj", async () => {
    const res = await handleAdmin(new Request("https://nordshuffle.com/admin/login"), {
      ADMIN_PASSWORD_HASH: "x",
    });
    expect(res.status).toBe(503);
    expect(await res.text()).toContain("D1");
  });

  it("hash-generatoren og statiske filer er tilgjengelige uten database", async () => {
    for (const p of ["/admin/passord", "/admin/admin.js", "/admin/style.css"]) {
      const res = await handleAdmin(new Request(`https://nordshuffle.com${p}`), {});
      expect(res.status, p).toBe(200);
      expect(res.headers.get("x-robots-tag"), p).toContain("noindex");
    }
    const page = await (
      await handleAdmin(new Request("https://nordshuffle.com/admin/passord"), {})
    ).text();
    expect(page).not.toMatch(/<form[^>]*method="post"/i); // passordet sendes aldri til serveren
  });
});
