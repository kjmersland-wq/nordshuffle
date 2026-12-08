import { describe, expect, it } from "vitest";
import { bands } from "@/data/bands";
import { filterBands, lineupOf, SEASONS } from "@/lib/band-filters";

describe("band filters", () => {
  it("maps member counts to line-up sizes", () => {
    expect(lineupOf(1)).toBe("solo");
    expect(lineupOf(2)).toBe("solo");
    expect(lineupOf(3)).toBe("trio");
    expect(lineupOf(5)).toBe("small");
    expect(lineupOf(6)).toBe("large");
  });
  it("filters by genre", () => {
    expect(filterBands(bands, { genre: "blues" })).toHaveLength(1);
    expect(filterBands(bands, { genre: "americana" })).toHaveLength(0);
  });
  it("filters by line-up", () => {
    expect(filterBands(bands, { lineup: "small" })).toHaveLength(1);
    expect(filterBands(bands, { lineup: "trio" })).toHaveLength(0);
  });
  it("filters by availability months", () => {
    expect(filterBands(bands, { months: SEASONS.summer })).toHaveLength(1);
    expect(filterBands(bands, { months: SEASONS.winter })).toHaveLength(0);
  });
  it("filters by venue type", () => {
    expect(filterBands(bands, { venue: "club" })).toHaveLength(1);
    expect(filterBands(bands, { venue: "festival" })).toHaveLength(1);
    expect(filterBands(bands, { venue: "both" })).toHaveLength(1);
    const clubOnly = bands.map((b) => ({ ...b, venues: ["club" as const] }));
    expect(filterBands(clubOnly, { venue: "both" })).toHaveLength(0);
    expect(filterBands(clubOnly, { venue: "festival" })).toHaveLength(0);
  });
  it("finds the placeholder band under blues rock, not under Americana", () => {
    expect(filterBands(bands, { genre: "bluesrock" })).toHaveLength(1);
    expect(filterBands(bands, { genre: "americana" })).toHaveLength(0);
  });
});
