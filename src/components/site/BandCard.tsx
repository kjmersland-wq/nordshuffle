import type { Band } from "@/data/bands";
import { t, type Lang } from "@/i18n";
import { LLink } from "./LLink";
import { PlaceholderImage } from "./PlaceholderImage";

export function BandCard({ band, lang }: { band: Band; lang: Lang }) {
  const d = t(lang);
  const cover = band.photos[0];
  return (
    <LLink lang={lang} to={`/bands/${band.slug}`} className="group block border border-border bg-card transition-colors hover:border-accent">
      <div className="aspect-[4/3] overflow-hidden">
        <PlaceholderImage label={d.common.placeholder} {...(cover?.src ? { src: cover.src } : {})} alt={band.name} className="transition-transform duration-500 group-hover:scale-105" />
      </div>
      <div className="p-5">
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {band.genres.map((g) => (
            <li key={g} className="border border-border px-1.5 py-0.5 text-[11px] uppercase tracking-wider text-muted-foreground">{d.genres[g]}</li>
          ))}
        </ul>
        <h3 className="text-4xl">{band.name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{band.hometown} · {band.members.count} {d.bands.members}</p>
        <p className="mt-4 font-display text-xl tracking-wider text-accent">{d.bands.viewProfile} →</p>
      </div>
    </LLink>
  );
}

export function MoreBandsCard({ lang }: { lang: Lang }) {
  const d = t(lang);
  return (
    <div className="flex min-h-72 flex-col justify-between border border-dashed border-border bg-card/40 p-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-widest text-accent">{d.common.placeholder}</p>
        <h3 className="mt-3 text-4xl text-muted-foreground">{d.bands.moreTitle}</h3>
        <p className="mt-3 text-sm text-muted-foreground">{d.bands.moreBody}</p>
      </div>
      <LLink lang={lang} to="/join" className="mt-6 font-display text-xl tracking-wider text-primary hover:text-accent">{d.bands.moreCta} →</LLink>
    </div>
  );
}
