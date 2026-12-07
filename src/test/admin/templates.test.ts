// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  KINDS,
  LANGS,
  MISSING_REASON,
  SUBJECT_MAX,
  T,
  VARIABLES,
  WORDS_MAX,
  defaultTemplate,
  fieldsFor,
  render,
  unfilled,
  unknownVars,
  wordCount,
  type Kind,
  type Lang,
} from "@/admin/mail-templates";

const ORG = {
  name: "Elektrėnų bliuzo ir džiazo festivalis Jaunystė",
  contact_person: "Bogdan",
  city: "Elektrėnai",
  festival_date: "24.–26.07.2027",
};
const BAND = {
  name: "Kristiansand Shuffle Orchestra",
  page_url: "https://nordshuffle.com/bands/kso",
  epk_url: "https://nordshuffle.com/files/kso-epk.pdf",
  youtube_urls: "https://www.youtube.com/watch?v=live123\nhttps://youtu.be/studio",
  bio: JSON.stringify({ en: "Raw blues from the south coast." }),
};
const REASON = "they play raw Chicago shuffles that would suit your late-night audience perfectly";
const langs = Object.keys(LANGS) as Lang[];
const kinds = Object.keys(KINDS) as Kind[];

const draft = (kind: Kind, lang: Lang, contact = "Bogdan") =>
  render(
    defaultTemplate(kind, lang),
    fieldsFor(lang, { ...ORG, contact_person: contact }, BAND, {
      grunn: REASON,
      lastDate: "01.03.2027",
      previousSubject: T[lang].perm_subject,
    }),
  );

describe("e-postmaler", () => {
  it("har alle sju språk med samme nøkler", () => {
    expect(new Set(Object.keys(T))).toEqual(new Set(["en", "pl", "et", "lv", "lt", "de", "no"]));
    const keys = Object.keys(T.en).sort();
    for (const l of langs) expect(Object.keys(T[l]).sort()).toEqual(keys);
  });

  for (const lang of langs) {
    for (const kind of kinds) {
      for (const contact of ["Bogdan", ""]) {
        it(`${kind}/${lang}${contact ? "" : " uten kontaktperson"} følger reglene`, () => {
          const d = draft(kind, lang, contact);
          expect(d.subject.length).toBeGreaterThan(0);
          expect(d.subject.length).toBeLessThanOrEqual(SUBJECT_MAX);
          expect(wordCount(d.body)).toBeLessThan(WORDS_MAX);
          expect(d.body).toContain(T[lang].unsub);
          expect(d.body).toContain("Kjell Mersland");
          expect(d.body).toContain("nordshuffle.com");
          expect(unknownVars(d.subject + d.body)).toEqual([]);
          expect(unfilled(d.body)).toEqual([]);
          expect(d.body.toLowerCase()).not.toContain("spotify");
        });
      }
    }

    it(`tillatelsesforespørselen (${lang}) inneholder ikke tilbud`, () => {
      const d = draft("permission", lang);
      for (const bad of [BAND.name, "youtu", "epk", "http"])
        expect(d.body.toLowerCase()).not.toContain(bad.toLowerCase());
      expect(d.body).toContain("?");
    });

    it(`svar på interesse (${lang}) har lenker og to spørsmål`, () => {
      const d = draft("interest", lang);
      expect(d.body).toContain(BAND.epk_url);
      expect(d.body).toContain("watch?v=live123"); // live-video først
      expect(d.body).not.toContain("youtu.be/studio");
      const main = d.body.split(T[lang].sign)[0]?.replace(/https?:\/\/\S+/g, "") ?? "";
      expect(main.split("?").length - 1).toBe(2); // ett nysgjerrig spørsmål + én avslutning
    });

    it(`oppfølging (${lang}) svarer på forrige emne`, () => {
      const d = draft("followup", lang);
      expect(d.subject.startsWith("Re: ")).toBe(true);
      expect(d.body).toContain("01.03.2027");
    });
  }

  it("bruker kontaktperson i hilsenen", () => {
    expect(draft("permission", "de", "Anna").body.startsWith("Hallo Anna,")).toBe(true);
    expect(draft("permission", "de", "").body.startsWith("Guten Tag,")).toBe(true);
    expect(draft("permission", "pl", "Anna").body.startsWith("Dzień dobry,")).toBe(true);
  });

  it("markerer manglende felter", () => {
    const d = render(
      defaultTemplate("interest", "en"),
      fieldsFor("en", { name: "X" }, { name: "B" }),
    );
    expect(d.body).toContain(MISSING_REASON);
    expect(unfilled(d.body)).toHaveLength(3); // grunn, presskit, video
    expect(d.body).toContain("next season");
    const d2 = render(
      defaultTemplate("interest", "en"),
      fieldsFor("en", { name: "X", festival_date: "12.08.2027" }, BAND, { grunn: REASON }),
    );
    expect(d2.body).toContain("around 12.08.2027");
  });

  it("emne uten band får ikke hengende bindestrek", () => {
    for (const l of langs) {
      const d = render(defaultTemplate("interest", l), fieldsFor(l, { name: "X" }, null));
      expect(d.subject.startsWith(" ") || d.subject.startsWith("–")).toBe(false);
      expect(d.subject).not.toContain("[[");
    }
  });

  it("variabler med norske navn fungerer i egne maler", () => {
    const tpl = {
      subject: "Hei {arrangør}",
      body: "{hilsen}\n{kontaktperson} i {by}: {band}, {lenke_presskit}, {bio}\n{avmelding}",
    };
    const d = render(
      tpl,
      fieldsFor("no", { name: "Blues Club", contact_person: "Ola", city: "Riga" }, BAND),
    );
    expect(d.subject).toBe("Hei Blues Club");
    expect(d.body).toContain(
      "Ola i Riga: Kristiansand Shuffle Orchestra, https://nordshuffle.com/files/kso-epk.pdf, Raw blues",
    );
    expect(Object.keys(VARIABLES)).toEqual(
      expect.arrayContaining(["arrangør", "kontaktperson", "band", "by", "lenke_presskit"]),
    );
    expect(unknownVars("{arrangor} {ukjent}")).toEqual(["{arrangor}", "{ukjent}"]);
  });
});
