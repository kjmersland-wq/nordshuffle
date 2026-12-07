import { bands } from "@/data/bands";
import { t, type Lang } from "@/i18n";
import { LLink } from "@/components/site/LLink";
import { BandCard, MoreBandsCard } from "@/components/site/BandCard";
import { ShuffleBeat, ShuffleDivider } from "@/components/site/ShuffleBeat";

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const h = d.home;
  const featured = bands.filter((b) => b.featured);
  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-ember">
        <div className="halftone absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="scratches absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 md:pb-32 md:pt-28">
          <ShuffleBeat className="mb-6" />
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">{h.kicker}</p>
          <h1 className="mt-4 max-w-4xl text-6xl uppercase sm:text-7xl md:text-[8.5rem]">{h.heroTitle}</h1>
          <p className="mt-6 max-w-xl text-lg text-foreground/85">{h.heroSub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LLink lang={lang} to="/bands" className="bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
              {h.heroCta}
            </LLink>
            <a href="#how" className="border border-foreground/40 px-6 py-3 font-display text-2xl tracking-wider transition-colors hover:border-accent hover:text-accent">
              {h.heroCta2}
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{h.whatKicker}</p>
          <h2 className="mt-3 text-5xl uppercase md:text-6xl">{h.whatTitle}</h2>
        </div>
        <div className="space-y-4 text-foreground/85">
          <p>{h.whatBody1}</p>
          <p>{h.whatBody2}</p>
          <ul className="space-y-2 pt-2">
            {h.whatPoints.map((p) => (
              <li key={p} className="flex gap-3"><span className="mt-2 h-2 w-4 shrink-0 rounded-full bg-accent" aria-hidden="true" />{p}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-5xl uppercase">{h.featuredTitle}</h2>
          <LLink lang={lang} to="/bands" className="font-display text-xl tracking-wider text-accent hover:text-primary">{h.featuredAll} →</LLink>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((b) => <BandCard key={b.slug} band={b} lang={lang} />)}
          <MoreBandsCard lang={lang} />
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <ShuffleDivider className="mb-14" />
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{h.orgKicker}</p>
        <h2 className="mt-3 text-5xl uppercase md:text-6xl">{h.orgTitle}</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {h.steps.map((s, i) => (
            <li key={s.t} className="relative border border-border bg-card p-6">
              <span className="font-display text-7xl text-primary/80">0{i + 1}</span>
              <h3 className="mt-2 text-3xl">{s.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
        <div className="bg-primary p-8 text-primary-foreground md:p-10">
          <h2 className="text-5xl uppercase">{h.finalOrgTitle}</h2>
          <p className="mt-3">{h.finalOrgBody}</p>
          <LLink lang={lang} to="/bands" className="mt-6 inline-block bg-ink px-5 py-3 font-display text-xl tracking-wider text-foreground hover:bg-card">{h.finalOrgCta} →</LLink>
        </div>
        <div className="relative overflow-hidden border border-border bg-card p-8 md:p-10">
          <div className="halftone absolute inset-0 opacity-20" aria-hidden="true" />
          <div className="relative">
            <h2 className="text-5xl uppercase">{h.finalBandTitle}</h2>
            <p className="mt-3 text-muted-foreground">{h.finalBandBody}</p>
            <LLink lang={lang} to="/join" className="mt-6 inline-block bg-accent px-5 py-3 font-display text-xl tracking-wider text-accent-foreground hover:bg-primary hover:text-primary-foreground">{h.finalBandCta} →</LLink>
          </div>
        </div>
      </section>
    </>
  );
}
