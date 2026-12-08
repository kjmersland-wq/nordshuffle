import { useMemo, useState } from "react";
import { bands as staticBands, type Band, type GenreKey } from "@/data/bands";
import { fill, t, type Lang } from "@/i18n";
import { filterBands, GENRES, LINEUPS, SEASONS, type LineupKey, type SeasonKey, VENUES, type VenueKey } from "@/lib/band-filters";
import { BandCard, MoreBandsCard } from "@/components/site/BandCard";
import { ShuffleBeat } from "@/components/site/ShuffleBeat";
import { cn } from "@/lib/utils";

const chip = (on: boolean) =>
  cn(
    "border px-3 py-1.5 text-sm transition-colors",
    on ? "border-accent bg-accent text-accent-foreground" : "border-border text-muted-foreground hover:border-foreground hover:text-foreground",
  );

export function BandsPage({ lang, bands = staticBands }: { lang: Lang; bands?: Band[] }) {
  const d = t(lang);
  const [genre, setGenre] = useState<GenreKey | undefined>();
  const [lineup, setLineup] = useState<LineupKey | undefined>();
  const [months, setMonths] = useState<number[]>([]);
  const [venue, setVenue] = useState<VenueKey | undefined>();

  const results = useMemo(
    () => filterBands(bands, { ...(genre ? { genre } : {}), ...(lineup ? { lineup } : {}), ...(venue ? { venue } : {}), months }),
    [bands, genre, lineup, venue, months],
  );
  const toggleMonth = (m: number) => setMonths((ms) => (ms.includes(m) ? ms.filter((x) => x !== m) : [...ms, m]));
  const seasonOn = (s: SeasonKey) => SEASONS[s].every((m) => months.includes(m));
  const toggleSeason = (s: SeasonKey) =>
    setMonths((ms) => (seasonOn(s) ? ms.filter((m) => !SEASONS[s].includes(m)) : Array.from(new Set([...ms, ...SEASONS[s]]))));
  const reset = () => { setGenre(undefined); setLineup(undefined); setVenue(undefined); setMonths([]); };
  const active = !!genre || !!lineup || !!venue || months.length > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-14">
      <ShuffleBeat className="mb-4" animated={false} />
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{d.bands.kicker}</p>
      <h1 className="mega mt-2 -ml-[0.04em] uppercase">{d.bands.title}<span className="sr-only"> – {d.bands.h1Sub}</span></h1>
      <p className="mt-4 max-w-2xl text-foreground/85">{d.bands.intro}</p>

      <section aria-label={d.bands.filters} className="mt-6 md:mt-10 space-y-6 border-2 border-foreground bg-card p-5 md:p-7">
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{d.bands.genre}</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!genre} className={chip(!genre)} onClick={() => setGenre(undefined)}>{d.bands.any}</button>
            {GENRES.map((g) => (
              <button key={g} type="button" aria-pressed={genre === g} className={chip(genre === g)} onClick={() => setGenre(genre === g ? undefined : g)}>{d.genres[g]}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{d.bands.lineup}</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!lineup} className={chip(!lineup)} onClick={() => setLineup(undefined)}>{d.bands.any}</button>
            {LINEUPS.map((l) => (
              <button key={l} type="button" aria-pressed={lineup === l} className={chip(lineup === l)} onClick={() => setLineup(lineup === l ? undefined : l)}>{d.bands.lineupOpts[l]}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{d.bands.venue}</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!venue} className={chip(!venue)} onClick={() => setVenue(undefined)}>{d.bands.any}</button>
            {VENUES.map((v) => (
              <button key={v} type="button" aria-pressed={venue === v} className={chip(venue === v)} onClick={() => setVenue(venue === v ? undefined : v)}>{d.bands.venueOpts[v]}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{d.bands.availability}</legend>
          <p className="mb-1 text-xs text-muted-foreground">{d.bands.seasonsLabel}</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {(Object.keys(SEASONS) as SeasonKey[]).map((s) => (
              <button key={s} type="button" aria-pressed={seasonOn(s)} className={chip(seasonOn(s))} onClick={() => toggleSeason(s)}>{d.bands.seasons[s]}</button>
            ))}
          </div>
          <p className="mb-1 text-xs text-muted-foreground">{d.bands.monthsLabel}</p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {d.months.map((name, i) => {
              const m = i + 1;
              const on = months.includes(m);
              return <button key={m} type="button" aria-pressed={on} className={cn(chip(on), "px-0 capitalize")} onClick={() => toggleMonth(m)}>{name}</button>;
            })}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm" aria-live="polite">{fill(d.bands.results, { n: results.length })}</p>
          {active && <button type="button" onClick={reset} className="text-sm text-accent underline underline-offset-4">{d.bands.reset}</button>}
        </div>
      </section>

      <div className="mt-8 md:mt-14 grid gap-6 md:gap-10 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((b, i) => <BandCard key={b.slug} band={b} lang={lang} index={i} />)}
        {results.length === 0 && (
          <div className="border border-dashed border-primary p-8 sm:col-span-2 lg:col-span-2">
            <h2 className="text-4xl uppercase">{d.bands.emptyTitle}</h2>
            <p className="mt-2 text-muted-foreground">{d.bands.emptyBody}</p>
            <button type="button" onClick={reset} className="mt-5 bg-primary px-5 py-2 font-display text-xl tracking-wider text-primary-foreground">{d.bands.reset}</button>
          </div>
        )}
        <MoreBandsCard lang={lang} />
      </div>
    </div>
  );
}
