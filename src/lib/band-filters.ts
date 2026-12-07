import type { Band, GenreKey } from "@/data/bands";

export type VenueKey = "club" | "festival" | "both";
export const VENUES: VenueKey[] = ["club", "festival", "both"];

export type LineupKey = "solo" | "trio" | "small" | "large";
export type SeasonKey = "winter" | "spring" | "summer" | "autumn";

export const GENRES: GenreKey[] = ["blues", "jazz", "bluesjazz", "bluesrock", "roots", "soul", "delta", "americana"];
export const LINEUPS: LineupKey[] = ["solo", "trio", "small", "large"];
export const SEASONS: Record<SeasonKey, number[]> = {
  winter: [1, 2, 12],
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
};

export function lineupOf(count: number): LineupKey {
  if (count <= 2) return "solo";
  if (count === 3) return "trio";
  if (count <= 5) return "small";
  return "large";
}

export function availableMonths(band: Band): Set<number> {
  const s = new Set<number>();
  for (const w of band.availability) for (let m = w.from; m <= w.to; m++) s.add(m);
  return s;
}

export type BandFilter = { genre?: GenreKey; lineup?: LineupKey; months?: number[]; venue?: VenueKey };

export function filterBands(list: Band[], f: BandFilter): Band[] {
  return list.filter((b) => {
    if (f.genre && !b.genres.includes(f.genre)) return false;
    if (f.lineup && lineupOf(b.members.count) !== f.lineup) return false;
    if (f.venue === "both" && !(b.venues.includes("club") && b.venues.includes("festival"))) return false;
    if (f.venue && f.venue !== "both" && !b.venues.includes(f.venue)) return false;
    if (f.months && f.months.length > 0) {
      const av = availableMonths(b);
      if (!f.months.some((m) => av.has(m))) return false;
    }
    return true;
  });
}
