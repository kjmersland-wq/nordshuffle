// @vitest-environment node
// Bandskjemaet → /admin/innsendinger → redigering → publisering. Nettsiden skal bare få den redigerte teksten.
import { describe, expect, it } from "vitest";
import { handlePublic } from "@/admin/public";
import { Db, ensureSchema } from "@/admin/db";
import { publishedBands } from "@/admin/profiles";
import { Client, loggedIn, makeEnv, unescape } from "./helpers";

const dec = (s: string): string => decodeURIComponent(s.replace(/\+/g, " "));
const RAW = "Vi er fire karer fra Kristiansand som har spilt sammen siden 2019, mest på puber.";

function bandForm(extra: Record<string, string> = {}): FormData {
  const fd = new FormData();
  const v: Record<string, string> = {
    bandName: "Sørlandsk Shuffle",
    region: "Kristiansand, Agder",
    description: RAW,
    memberCount: "2",
    member0Name: "Ola",
    member0Role: "gitar og vokal",
    member0About: "Har spilt blues i 20 år",
    member1Name: "Kari",
    member1Role: "trommer",
    feedback: "«Beste konserten i år» – Ola på Kick",
    video1: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    video2: "https://youtu.be/abcdefghijk",
    songs: "",
    releases: "EP 2024",
    photographer: "Kari Foto",
    people: "4",
    compact: "ja",
    tech: "Vi trenger to gitarforsterkere.",
    contactPerson: "Ola Nordmann",
    email: "Ola@Example.com",
    phone: "+47 900 00 000",
    message: "Hei Kjell!",
    ...extra,
  };
  for (const [k, x] of Object.entries(v)) fd.set(k, x);
  if (!("photoLink" in extra)) {
    fd.set(
      "photoFile",
      new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], "b.jpg", {
        type: "image/jpeg",
      }),
    );
  }
  return fd;
}

async function submit(
  env: Record<string, unknown>,
  fd: FormData,
  ip = "198.51.100.4",
  origin = "https://nordshuffle.com",
) {
  const res = await handlePublic(
    new Request("https://nordshuffle.com/api/band-innsending", {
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

const media = (env: Record<string, unknown>, id: number) =>
  handlePublic(new Request(`https://nordshuffle.com/media/band/${id}`), env);

function profileForm(
  csrf: string,
  extra: Record<string, string | string[]> = {},
): Record<string, string | string[]> {
  return {
    csrf,
    name: "Sørlandsk Shuffle",
    slug: "sorlandsk-shuffle",
    hometown: "Kristiansand, Norway",
    genres: ["blues", "roots"],
    venues: ["club", "festival"],
    short_bio_en: "A hard-swinging four-piece from Norway's south coast.",
    long_bio_en: "Edited long text.\n\nSecond paragraph.",
    short_bio_no: "",
    long_bio_no: "",
    members_count: "4",
    member_roles_en: "Vocals & guitar, drums",
    videos: "https://www.youtube.com/watch?v=dQw4w9WgXcQ | Live at Kick | live",
    quotes: "",
    use_upload: "1",
    photo_url: "",
    photo_credit: "Kari Foto",
    set_length_en: "2 × 45 min",
    stage_needs_en: "Small stages are fine.",
    compact_setup_en: "",
    tech_rider_url: "",
    website: "",
    contact_email: "kjell@nordshuffle.com",
    ...extra,
  };
}

describe("innsending fra bandskjemaet", () => {
  it("lagrer alt bandet sendte, med bilde, og viser det i admin", async () => {
    const { c, db, env } = await loggedIn();
    const r = await submit(env, bandForm());
    expect(r.status).toBe(200);
    expect(r.data.ok).toBe(true);
    const s = db.one<Record<string, string>>("SELECT * FROM submissions");
    expect(s).toMatchObject({
      band_name: "Sørlandsk Shuffle",
      description: RAW,
      email: "ola@example.com",
      compact: "1",
      status: "ny",
    });
    expect(JSON.parse(s?.["members"] ?? "[]")).toEqual([
      { name: "Ola", role: "gitar og vokal", about: "Har spilt blues i 20 år" },
      { name: "Kari", role: "trommer", about: "" },
    ]);
    expect(db.one("SELECT COUNT(*) AS n FROM submission_images")?.["n"]).toBe(1);

    const list = await c.get("/admin/innsendinger");
    expect(list.text).toContain("Sørlandsk Shuffle");
    expect(list.text).toContain("Ny");
    const page = await c.get(`/admin/innsendinger/${r.data.id}`);
    for (const t of [
      RAW,
      "Har spilt blues i 20 år",
      "Vi trenger to gitarforsterkere.",
      "Hei Kjell!",
      "ola@example.com",
      "+47 900 00 000",
      "EP 2024",
      "Kari Foto",
    ]) {
      expect(unescape(page.text)).toContain(t);
    }
    // Bildet vises i admin, men ikke offentlig før publisering.
    const img = await c.get(`/admin/innsendinger/${r.data.id}/bilde`);
    expect(img.status).toBe(200);
    expect(img.headers.get("content-type")).toBe("image/jpeg");
    expect((await media(env, 1)).status).toBe(404);
  });

  it("avviser ugyldig skjema, andre nettsteder, honningkrukke og for mange innsendinger", async () => {
    const env = await makeEnv();
    await ensureSchema(new Db(env.DB));
    const bad = await submit(env, bandForm({ video1: "https://vimeo.com/1", email: "nei" }));
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.data.errors ?? {})).toEqual(expect.arrayContaining(["video1", "email"]));
    expect((await submit(env, bandForm(), "1.1.1.1", "https://evil.example")).status).toBe(403);
    const bot = await submit(env, bandForm({ website: "spam" }));
    expect(bot.data.ok).toBe(true);
    expect(env.DB.one("SELECT COUNT(*) AS n FROM submissions")?.["n"] ?? 0).toBe(0);
    for (let i = 0; i < 5; i++)
      expect((await submit(env, bandForm(), "192.0.2.9")).status).toBe(200);
    expect((await submit(env, bandForm(), "192.0.2.9")).status).toBe(429);
    expect((await submit(env, bandForm(), "192.0.2.10")).status).toBe(200);
  });

  it("krever innlogging for innsendinger", async () => {
    const env = await makeEnv();
    await submit(env, bandForm());
    const anon = new Client(env);
    expect((await anon.get("/admin/innsendinger")).location).toBe("/admin/login");
    expect((await anon.get("/admin/innsendinger/1/bilde")).location).toBe("/admin/login");
  });
});

describe("redigering og publisering", () => {
  it("publiserer bare den redigerte teksten, og bare når bandet har godkjent", async () => {
    const { c, csrf, db, env } = await loggedIn();
    const { data } = await submit(env, bandForm());
    const id = data.id as number;
    const pub = () => publishedBands(new Db(env.DB));

    // Første visning: ingen av bandets tekster er fylt inn i de offentlige feltene.
    const first = await c.get(`/admin/innsendinger/${id}`);
    expect(first.text).toContain('name="long_bio_no" id="long_bio_no" rows="9"></textarea>');
    expect(first.text).toContain("Lagre profilen én gang");

    const saved = await c.post(`/admin/innsendinger/${id}/profil`, profileForm(csrf));
    expect(saved.location).toContain("msg=Profilen");
    expect(db.one("SELECT status FROM submissions")?.["status"]).toBe("under_arbeid");

    // Uten godkjenning fra bandet: ingen publiseringsknapp, og publisering avvises.
    const page = await c.get(`/admin/innsendinger/${id}`);
    expect(unescape(page.text)).toContain("at bandet har godkjent teksten");
    expect(unescape(page.text)).toContain("Ingenting blir publisert før dere har sagt ja.");
    expect(unescape(page.text)).toContain("A hard-swinging four-piece");
    const denied = await c.post(`/admin/innsendinger/${id}/publiser`, { csrf });
    expect(dec(denied.location)).toContain("godkjent");
    expect(await pub()).toEqual([]);

    await c.post(`/admin/innsendinger/${id}/profil`, profileForm(csrf, { approved: "1" }));
    const ok = await c.post(`/admin/innsendinger/${id}/publiser`, { csrf });
    expect(dec(ok.location)).toContain("er publisert");
    expect(db.one("SELECT status FROM submissions")?.["status"]).toBe("publisert");

    const bands = await pub();
    expect(bands).toHaveLength(1);
    const b = bands[0];
    expect(b?.slug).toBe("sorlandsk-shuffle");
    expect(b?.shortBio.en).toBe("A hard-swinging four-piece from Norway's south coast.");
    expect(b?.genres).toEqual(["blues", "roots"]);
    expect(b?.videos).toEqual([
      { youtubeId: "dQw4w9WgXcQ", kind: "live", title: { en: "Live at Kick" } },
    ]);
    expect(b?.photos[0]?.src).toMatch(/^\/media\/band\/\d+$/);
    // Råteksten fra bandet finnes ingen steder i det offentlige.
    const pubJson = JSON.stringify(bands);
    for (const t of [
      RAW,
      "Har spilt blues",
      "gitarforsterkere",
      "ola@example.com",
      "Hei Kjell",
      "900 00 000",
    ]) {
      expect(pubJson).not.toContain(t);
    }
    // Bildet er nå offentlig.
    expect((await media(env, Number(b?.photos[0]?.src?.split("/").pop()))).status).toBe(200);

    // Fjernes godkjenningen, tas profilen ned.
    const back = await c.post(`/admin/innsendinger/${id}/profil`, profileForm(csrf));
    expect(dec(back.location)).toContain("tatt ned");
    expect(await pub()).toEqual([]);
  });

  it("avpubliserer, stopper opptatt adresse og sletter alt", async () => {
    const { c, csrf, db, env } = await loggedIn();
    const a = (await submit(env, bandForm(), "10.0.0.1")).data.id as number;
    const b = (await submit(env, bandForm(), "10.0.0.2")).data.id as number;
    await c.post(`/admin/innsendinger/${a}/profil`, profileForm(csrf, { approved: "1" }));
    await c.post(`/admin/innsendinger/${a}/publiser`, { csrf });
    const clash = await c.post(`/admin/innsendinger/${b}/profil`, profileForm(csrf));
    expect(dec(clash.location)).toContain("allerede i bruk");
    const reserved = await c.post(
      `/admin/innsendinger/${b}/profil`,
      profileForm(csrf, { slug: "band-name-placeholder" }),
    );
    expect(dec(reserved.location)).toContain("allerede i bruk");

    await c.post(`/admin/innsendinger/${a}/avpubliser`, { csrf });
    expect(await publishedBands(new Db(env.DB))).toEqual([]);
    expect(db.one("SELECT status FROM submissions WHERE id = ?", a)?.["status"]).toBe(
      "under_arbeid",
    );

    await c.post(`/admin/innsendinger/${a}/slett`, { csrf, confirm: "on" });
    expect(db.one("SELECT COUNT(*) AS n FROM submissions WHERE id = ?", a)?.["n"]).toBe(0);
    expect(db.one("SELECT COUNT(*) AS n FROM band_profiles")?.["n"]).toBe(0);
    expect(
      db.one("SELECT COUNT(*) AS n FROM submission_images WHERE submission_id = ?", a)?.["n"],
    ).toBe(0);
  });

  it("varselsadressen lagres i Innstillinger", async () => {
    const { c, csrf, db } = await loggedIn();
    const r = await c.post("/admin/innstillinger", {
      csrf,
      mail_from: "kjell@nordshuffle.com",
      mail_from_name: "Kjell Mersland",
      signature: "",
      daily_limit: "15",
      notify_email: "varsel@example.com",
    });
    expect(r.location).toContain("msg=");
    expect(db.one("SELECT value FROM settings WHERE key = 'notify_email'")?.["value"]).toBe(
      "varsel@example.com",
    );
  });
});
