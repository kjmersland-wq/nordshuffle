import { describe, expect, it } from "vitest";
import { LANGS } from "@/i18n/config";
import { t } from "@/i18n";

// Et langt, realistisk bandnavn og hjemsted, så malene også holder for ekte band.
const fill = (s: string) =>
  s.replaceAll("{name}", "Blues Brothers Band X").replaceAll("{town}", "Kristiansand");
const PAGES = ["home", "bands", "about", "join", "band"] as const;

describe("SEO-metadata", () => {
  for (const lang of LANGS) {
    for (const page of PAGES) {
      it(`${lang}/${page}: title under 60 og description høyst 155 tegn`, () => {
        const m = t(lang).meta[page];
        expect(fill(m.title).length).toBeLessThan(60);
        expect(fill(m.desc).length).toBeLessThanOrEqual(155);
        expect(m.title).toContain("Nordshuffle");
      });
    }
    it(`${lang}: unike titler per side`, () => {
      const titles = PAGES.map((p) => t(lang).meta[p].title);
      expect(new Set(titles).size).toBe(titles.length);
    });
    it(`${lang}: H1 på forsiden nevner Nordshuffle`, () => {
      expect(t(lang).home.h1).toContain("Nordshuffle");
    });
  }
});
