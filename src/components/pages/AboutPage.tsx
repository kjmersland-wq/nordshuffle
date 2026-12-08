import { t, type Lang } from "@/i18n";
import { ShuffleBeat } from "@/components/site/ShuffleBeat";

export function AboutPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const a = d.about;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{a.kicker}</p>
      <h1 className="mt-2 max-w-5xl text-7xl uppercase leading-[0.82] tracking-tight md:text-[10rem]">{a.title}</h1>
      <div className="mt-6 grid gap-6 md:mt-12 md:gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="relative aspect-square max-w-sm overflow-hidden border border-border bg-ember" role="img" aria-label={`Kjell Mersland — ${a.initialsNote}`}>
          <div className="halftone absolute inset-0 opacity-40" aria-hidden="true" />
          <div className="scratches absolute inset-0" aria-hidden="true" />
          <span className="absolute inset-0 flex items-center justify-center font-display text-[9rem] text-foreground/90" aria-hidden="true">KM</span>
          <span className="absolute bottom-2 left-2 bg-ink/80 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-accent">{a.initialsNote}</span>
        </div>
        <div className="space-y-5 text-lg text-foreground/85">
          <p>{a.p1}</p>
          <p>{a.p2}</p>
          <p>{a.p3}</p>
          <div className="border-l-4 border-accent bg-card p-5" data-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">{d.start.label}</p>
            <p className="mt-2 text-foreground">{d.start.full}</p>
          </div>
          <ShuffleBeat className="py-4" />
          <h2 className="text-5xl uppercase text-foreground">{a.whyTitle}</h2>
          <p>{a.whyP}</p>
          <p className="border-l-4 border-primary bg-card p-4 text-base" data-reveal>{a.notAgency}</p>
        </div>
      </div>
    </div>
  );
}
