import type { Band } from "@/data/bands";
import { t, type Lang } from "@/i18n";
import { LLink } from "./LLink";
import { PlaceholderImage } from "./PlaceholderImage";

export function BandCard({ band, lang, index = 0 }: { band: Band; lang: Lang; index?: number }) {
  const d = t(lang);
  const cover = band.photos[0];
  return (
    <LLink lang={lang} to={`/bands/${band.slug}`} className="card-poster group relative block" data-reveal>
      <span className="tape -top-3 left-6 z-10 -rotate-3" aria-hidden="true" />
      <div className="torn bg-foreground p-2 text-ink">
        <div className="relative aspect-[4/5] overflow-hidden">
          <div className="ink h-full w-full">
            <PlaceholderImage label={d.common.placeholder} {...(cover?.src ? { src: cover.src } : {})} alt={band.name} />
          </div>
          <span className="stamp absolute right-3 top-3 text-xl text-accent">NORWAY → EUROPE</span>
          <span className="absolute bottom-2 left-3 font-display text-8xl leading-none text-outline">{String(index + 1).padStart(2, "0")}</span>
        </div>
        <div className="px-2 pb-3 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em]">{band.genres.map((g) => d.genres[g]).join(" / ")}</p>
          <p className="mt-2 flex flex-wrap gap-1.5">{band.venues.map((v) => <span key={v} className="border-2 border-ink px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest">{v === "club" ? d.band.clubReady : d.band.festivalReady}</span>)}</p>
          <h3 className="glitch mt-1 text-5xl uppercase leading-[0.85] tracking-tight">{band.name}</h3>
          <div className="mt-3 flex items-center justify-between border-t-2 border-ink pt-2 text-sm font-bold uppercase">
            <span>{band.hometown.split(",")[0]} · {band.members.count} {d.bands.members}</span>
            <span className="text-primary">{d.bands.viewProfile} →</span>
          </div>
        </div>
      </div>
    </LLink>
  );
}

export function MoreBandsCard({ lang }: { lang: Lang }) {
  const d = t(lang);
  return (
    <div className="relative flex min-h-80 flex-col justify-between border-2 border-dashed border-muted-foreground/50 p-6" data-reveal>
      <span className="stamp self-start text-lg text-accent">{d.common.placeholder}</span>
      <div>
        <h3 className="text-6xl uppercase leading-[0.85] text-outline">{d.bands.moreTitle}</h3>
        <p className="mt-4 text-sm text-muted-foreground">{d.bands.moreBody}</p>
      </div>
      <LLink lang={lang} to="/join" className="mt-6 font-display text-2xl tracking-wide text-primary hover:text-accent">{d.bands.moreCta} →</LLink>
    </div>
  );
}
