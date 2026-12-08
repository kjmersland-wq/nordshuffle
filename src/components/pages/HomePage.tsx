import { bands } from "@/data/bands";
import { t, type Lang } from "@/i18n";
import { LLink } from "@/components/site/LLink";
import { BandCard, MoreBandsCard } from "@/components/site/BandCard";
import { ShuffleBeat } from "@/components/site/ShuffleBeat";
import { Kinetic, Marquee, SectionNum } from "@/components/site/Marquee";
import { ShareButtons } from "@/components/site/ShareButtons";
import { PlaceholderImage } from "@/components/site/PlaceholderImage";
import { VenueMap } from "@/components/site/VenueMap";

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const h = d.home;
  const featured = bands.filter((b) => b.featured);
  return (
    <>
      <section className="relative overflow-hidden border-b-2 border-foreground">
        <div className="absolute inset-0 -z-0 opacity-70" aria-hidden="true">
          <div className="absolute -inset-y-24 right-0 w-full md:w-3/5" data-parallax="0.15">
            <PlaceholderImage label={`${d.common.placeholder} · hero`} className="opacity-80" />
          </div>
          <div className="absolute inset-0 bg-linear-to-r from-background via-background/70 to-transparent" />
        </div>
        <div className="relative mx-auto max-w-[96rem] pt-10 md:pt-16">
          <div className="flex items-center justify-between px-4 md:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-accent">{h.kicker}</p>
            <span className="stamp hidden text-xl text-primary sm:inline-block">NORWAY → EUROPE</span>
          </div>
          <h1 className="mt-6 select-none">
            <span className="sr-only">{h.h1}</span>
            <span className="mega-xl kinetic block -ml-[0.03em] uppercase" aria-hidden="true">
              <span><span>NORD</span></span><span className="ml-[0.05em] align-top font-sans text-[0.06em] font-bold tracking-[0.3em] text-accent"><span style={{ animationDelay: "0.3s" }}>EST. NORWAY</span></span>
            </span>
            <span className="mega-xl kinetic -mt-[0.04em] block whitespace-nowrap text-right uppercase text-outline" aria-hidden="true">
              <span><span style={{ animationDelay: "0.15s" }}>SHUFFLE</span></span>
            </span>
          </h1>
          <div className="grid gap-8 px-4 pb-8 pt-6 md:pt-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:px-8 md:pb-20">
            <div>
              <ShuffleBeat className="mb-5" beats={6} />
              <p className="max-w-3xl font-display text-5xl uppercase leading-[0.9] tracking-tight md:text-7xl">
                <Kinetic text={h.heroTitle} delay={0.35} />
              </p>
            </div>
            <div className="flex flex-col justify-end gap-6" data-reveal>
              <p className="max-w-md text-lg text-foreground/85">{h.heroSub}</p>
              <p className="flex max-w-md items-start gap-3 text-sm text-muted-foreground">
                <span className="mt-1.5 inline-block h-2 w-2 shrink-0 bg-accent" aria-hidden="true" />
                {d.start.short}
              </p>
              <div className="flex flex-wrap gap-3">
                <LLink lang={lang} to="/bands" className="bg-primary px-7 py-4 font-display text-3xl tracking-wide text-primary-foreground transition-transform hover:-rotate-2 hover:bg-accent hover:text-accent-foreground">
                  {h.heroCta} →
                </LLink>
                <a href="#how" className="border-2 border-foreground px-7 py-4 font-display text-3xl tracking-wide transition-colors hover:bg-foreground hover:text-background">
                  {h.heroCta2}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Marquee />

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-36">
        <SectionNum n="01" label={h.whatKicker} />
        <div className="grid gap-6 md:gap-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <h2 className="text-6xl uppercase leading-[0.85] tracking-tight md:text-8xl" data-reveal>{h.whatTitle}</h2>
          <div className="space-y-5 text-lg text-foreground/85" data-reveal>
            <p>{h.whatBody1}</p>
            <p>{h.whatBody2}</p>
            <ul className="space-y-3 border-t-2 border-foreground pt-5">
              {h.whatPoints.map((p) => (
                <li key={p} className="flex gap-3 font-bold uppercase tracking-wide"><span className="text-primary" aria-hidden="true">▶</span>{p}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 md:px-8">
        <SectionNum n="02" label={h.featuredTitle} />
        <div className="mb-6 md:mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-7xl uppercase tracking-tight md:text-9xl" data-reveal>{h.featuredTitle}</h2>
          <LLink lang={lang} to="/bands" className="font-display text-2xl tracking-wide text-accent hover:text-primary">{h.featuredAll} →</LLink>
        </div>
        <div className="grid gap-6 md:gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((b, i) => <BandCard key={b.slug} band={b} lang={lang} index={i} />)}
          <MoreBandsCard lang={lang} />
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-12 md:px-8 md:py-36">
        <SectionNum n="03" label={h.orgKicker} />
        <h2 className="max-w-4xl text-6xl uppercase leading-[0.85] tracking-tight md:text-8xl" data-reveal>{h.orgTitle}</h2>
        <div className="mt-8 md:mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          {h.venueCols.map((c, i) => (
            <article key={c.kicker} className={`torn min-w-0 p-6 sm:p-8 md:p-10 ${i === 0 ? "bg-foreground text-ink" : "bg-primary text-primary-foreground"}`} data-reveal>
              <p className="text-xs font-bold uppercase tracking-[0.3em]">{c.kicker}</p>
              <h3 className="mt-3 text-5xl uppercase leading-[0.9] md:text-6xl">{c.title}</h3>
              <p className="mt-4 max-w-md opacity-90">{c.d}</p>
              <ul className="mt-6 space-y-2 border-t-2 border-current pt-4 text-sm font-bold uppercase tracking-wide">
                {c.points.map((pt) => <li key={pt}>→ {pt}</li>)}
              </ul>
            </article>
          ))}
        </div>
        <ol className="mt-6 md:mt-10 grid border-2 border-foreground md:grid-cols-3">
          {h.steps.map((s, i) => (
            <li key={s.t} className="group relative border-foreground p-8 transition-colors hover:bg-foreground hover:text-background max-md:border-b-2 max-md:last:border-b-0 md:border-r-2 md:last:border-r-0" data-reveal>
              <span className="font-display text-[8rem] leading-none text-outline-accent group-hover:text-primary">{i + 1}</span>
              <h3 className="mt-2 text-4xl uppercase">{s.t}</h3>
              <p className="mt-3 text-sm opacity-80">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="map" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-12 md:px-8 md:pb-36">
        <SectionNum n="04" label={d.map.kicker} />
        <div className="mb-6 grid gap-6 md:mb-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10">
          <h2 className="text-6xl uppercase leading-[0.85] tracking-tight md:text-8xl" data-reveal>{d.map.title}</h2>
          <p className="self-end text-lg text-foreground/85" data-reveal>{d.map.intro}</p>
        </div>
        <VenueMap lang={lang} />
      </section>

      <Marquee reverse outline />

      <section className="grid md:grid-cols-2">
        <div className="relative overflow-hidden bg-primary px-6 py-10 text-primary-foreground md:px-12 md:py-28" data-reveal>
          <div className="halftone absolute inset-0 opacity-30" aria-hidden="true" />
          <div className="relative">
            <h2 className="text-7xl uppercase leading-[0.85] md:text-9xl">{h.finalOrgTitle}</h2>
            <p className="mt-4 max-w-sm text-lg">{h.finalOrgBody}</p>
            <LLink lang={lang} to="/bands" className="mt-8 inline-block bg-ink px-7 py-4 font-display text-3xl tracking-wide text-foreground hover:-rotate-2">{h.finalOrgCta} →</LLink>
          </div>
        </div>
        <div className="relative overflow-hidden bg-ink px-6 py-10 md:px-12 md:py-28" data-reveal>
          <div className="scratches absolute inset-0" aria-hidden="true" />
          <div className="relative">
            <h2 className="text-7xl uppercase leading-[0.85] text-outline md:text-9xl">{h.finalBandTitle}</h2>
            <p className="mt-4 max-w-sm text-lg text-muted-foreground">{h.finalBandBody}</p>
            <LLink lang={lang} to="/join" className="mt-8 inline-block bg-accent px-7 py-4 font-display text-3xl tracking-wide text-accent-foreground hover:rotate-2">{h.finalBandCta} →</LLink>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-8 md:px-8 md:pt-16">
        <ShareButtons lang={lang} path="/" title={d.meta.home.title} />
      </div>
    </>
  );
}
