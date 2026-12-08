// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handleAdmin } from "@/admin/app";
import { checkLogin, safeEqual } from "@/admin/security";
import { Client, msgOf, EMAIL, PASSWORD, csrfOf, loggedIn, login, makeEnv } from "./helpers";

describe("passordsjekk", () => {
  it("bare riktig e-post og riktig passord godtas", async () => {
    const ok = (e: string, p: string) =>
      checkLogin(e, p, "admin@example.com", "et-langt-passord-123");
    expect(await ok("admin@example.com", "et-langt-passord-123")).toBe(true);
    expect(await ok("  Admin@Example.com ", "et-langt-passord-123")).toBe(true); // e-post: store/små bokstaver og mellomrom
    expect(await ok("admin@example.com", "Et-langt-passord-123")).toBe(false); // passord skiller store/små
    expect(await ok("admin@example.com", "et-langt-passord-12")).toBe(false);
    expect(await ok("noen@example.com", "et-langt-passord-123")).toBe(false);
    expect(await ok("admin@example.com", "")).toBe(false);
    expect(await checkLogin("", "", "", "")).toBe(false); // ikke satt opp: ingen slipper inn
    expect(await checkLogin("admin@example.com", "", "admin@example.com", "")).toBe(false);
    expect(await safeEqual("a", "")).toBe(false);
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

  for (const missing of ["ADMIN_EMAIL", "ADMIN_PASSWORD"]) {
    it(`uten ${missing} kan ingen logge inn, og feilmeldingen er enkel`, async () => {
      const env = await makeEnv({ [missing]: "" });
      const c = new Client(env);
      const page = await c.get("/admin/login");
      expect(page.text).toContain("Innlogging er ikke satt opp ennå");
      expect(page.text).toContain("ADMIN_EMAIL");
      expect(page.text).toContain("ADMIN_PASSWORD");
      expect(page.text).not.toContain("hash");
      // heller ikke med tomt passord eller den andre verdien
      for (const password of [PASSWORD, ""]) {
        const r = await c.post("/admin/login", {
          email: missing === "ADMIN_EMAIL" ? "" : EMAIL,
          password,
          csrf: csrfOf(page.text),
        });
        expect(r.location).toContain("/admin/login");
      }
      expect((await c.get("/admin")).location).toContain("/admin/login");
    });
  }

  it("bytter man passord, slutter gamle sesjoner å virke", async () => {
    const { c, env } = await loggedIn();
    expect((await c.get("/admin")).status).toBe(200);
    env["ADMIN_PASSWORD"] = "et-helt-nytt-passord-456";
    expect((await c.get("/admin")).location).toContain("/admin/login");
    expect((await login(c, EMAIL, PASSWORD)).location).toContain("/admin/login");
    expect((await login(c, EMAIL, "et-helt-nytt-passord-456")).location).toBe("/admin");
  });

  it("passordet havner aldri i databasen eller cookies", async () => {
    const { c, db } = await loggedIn();
    const dump = JSON.stringify(
      db
        .all("SELECT name FROM sqlite_master WHERE type = 'table'")
        .map((t) => db.all(`SELECT * FROM ${(t as { name: string }).name}`)),
    );
    expect(dump).not.toContain(PASSWORD);
    expect([...c.cookies.values()].join(" ")).not.toContain(PASSWORD);
    const decoded = [...c.cookies.values()].map((v) => {
      try {
        return atob((v.split(".")[0] ?? "").replace(/-/g, "+").replace(/_/g, "/"));
      } catch {
        return "";
      }
    });
    expect(decoded.join(" ")).not.toContain(PASSWORD);
  });

  it("uten D1-binding vises en tydelig feil, ikke en krasj", async () => {
    const res = await handleAdmin(new Request("https://nordshuffle.com/admin/login"), {
      ADMIN_EMAIL: "a@b.no",
      ADMIN_PASSWORD: "x",
    });
    expect(res.status).toBe(503);
    expect(await res.text()).toContain("D1");
  });

  it("statiske filer er tilgjengelige uten database, og /admin/passord finnes ikke lenger", async () => {
    for (const p of ["/admin/admin.js", "/admin/style.css"]) {
      const res = await handleAdmin(new Request(`https://nordshuffle.com${p}`), {});
      expect(res.status, p).toBe(200);
      expect(res.headers.get("x-robots-tag"), p).toContain("noindex");
    }
    const { c } = await loggedIn();
    const gone = await c.get("/admin/passord");
    expect(gone.status).toBe(404);
    expect((await c.get("/admin/login")).text).not.toContain("/admin/passord");
    expect((await c.get("/admin/innstillinger")).text).toContain("ADMIN_PASSWORD");
    expect((await new Client(await makeEnv()).get("/admin/passord")).status).toBe(404);
  });

  it("det finnes ingen registrering eller andre brukere", async () => {
    const { c } = await loggedIn();
    for (const p of ["/admin/registrer", "/admin/brukere", "/admin/signup"]) {
      expect((await c.get(p)).status, p).toBe(404);
    }
  });
});
