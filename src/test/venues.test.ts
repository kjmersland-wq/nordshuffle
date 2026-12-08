import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COVERED_COUNTRIES, venueEmail, venues } from "@/data/venues";

describe("konsertstedene på kartet", () => {
  it("har ett merke per sted fra kontaktlisten, med riktig e-post", () => {
    const list = readFileSync("seed/contact-list.csv", "utf8").trim().split(/\r?\n/).slice(1);
    expect(venues).toHaveLength(list.length);
    for (const line of list) {
      const [country, , name, , email] = line.split(";");
      const v = venues.find((x) => x.name === name);
      expect(v, name).toBeDefined();
      expect(v!.country).toBe(country);
      expect(venueEmail(v!)).toBe(email);
    }
  });

  it("ligger innenfor kartutsnittet og i land vi dekker", () => {
    for (const v of venues) {
      expect(COVERED_COUNTRIES).toContain(v.country);
      expect(v.lat).toBeGreaterThan(45.6);
      expect(v.lat).toBeLessThan(59.8);
      expect(v.lon).toBeGreaterThan(5.2);
      expect(v.lon).toBeLessThan(28.6);
    }
  });
});
