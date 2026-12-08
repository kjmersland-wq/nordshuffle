import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, Mail, Globe, Play } from "lucide-react";
import { type Band, type Video, isFallback, loc } from "@/data/bands";
import { ShareButtons } from "@/components/site/ShareButtons";
import { HTML_LANG, LANGS, fill, t, type Lang } from "@/i18n";
import { availableMonths } from "@/lib/band-filters";
import { LLink } from "@/components/site/LLink";
import { PlaceholderImage } from "@/components/site/PlaceholderImage";
import { ShuffleBeat, ShuffleDivider } from "@/components/site/ShuffleBeat";
import { Marquee } from "@/components/site/Marquee";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const REGION_LABEL = { PL: "Poland", BALTICS: "Baltics", CZSK: "CZ/SK", DACH: "DACH" } as const;

function mailto(band: Band, lang: Lang) {
  const d = t(lang).band;
  const q = `subject=${encodeURIComponent(d.mailSubject)}&body=${encodeURIComponent(fill(d.mailBody, { name: band.name }))}`;
  return `mailto:${band.contactEmail}?${q}`;
}

function H2({ children, n }: { children: React.ReactNode; n: string }) {
  return (
    <div className="mb-5 md:mb-8 flex items-end gap-4 border-b-2 border-foreground pb-3" data-reveal>
      <span className="font-display text-6xl leading-none text-outline-accent md:text-8xl" aria-hidden="true">{n}</span>
      <h2 className="min-w-0 break-words pb-1 text-4xl uppercase sm:text-5xl tracking-tight md:text-7xl">{children}</h2>
    </div>
  );
}

export function BandPage({ band, lang }: { band: Band; lang: Lang }) {
  const d = t(lang);
  const b = d.band;
  const [bioOpen, setBioOpen] = useState(false);
  const [photoIdx, setPhotoIdx] = useState<number | null>(null);
  const showNote = isFallback(band.shortBio, lang);
  const live = band.videos.filter((v) => v.kind === "live");
  const studio = band.videos.filter((v) => v.kind === "studio");
  const months = availableMonths(band);
  const current = photoIdx === null ? undefined : band.photos[photoIdx];
  const step = (n: number) => setPhotoIdx((i) => (i === null ? i : (i + n + band.photos.length) % band.photos.length));

  return (
    <>
      <section className="relative overflow-hidden border-b-2 border-foreground">
        <div className="absolute inset-0 opacity-60" aria-hidden="true">
          <div className="absolute -inset-y-24 inset-x-0" data-parallax="0.12">
            <PlaceholderImage label={`${d.common.placeholder} · live`} {...(band.photos[0]?.src ? { src: band.photos[0].src } : {})} />
          </div>
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/60 to-background/20" />
        </div>
        <div className="relative px-4 pb-8 pt-6 md:px-8 md:pb-16 md:pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <LLink lang={lang} to="/bands" className="text-sm font-bold uppercase tracking-widest text-muted-foreground hover:text-accent">← {b.back}</LLink>
            <div className="flex gap-3">
              <span className="stamp text-xl text-primary">{b.liveShot}</span>
              {band.placeholder && <span className="stamp text-xl text-accent">{d.common.placeholder}</span>}
              {band.venues.includes("club") && <span className="stamp text-xl text-foreground">{b.clubReady}</span>}
            </div>
          </div>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.35em] text-accent md:mt-28">{band.hometown}</p>
          <h1 className="mt-3 font-display text-[clamp(3.5rem,13vw,14rem)] uppercase leading-[0.8] tracking-tight" data-reveal>{band.name}</h1>
          <ul className="mt-5 flex flex-wrap gap-2">
            {band.genres.map((g) => <li key={g} className="border-2 border-foreground px-2.5 py-0.5 font-display text-xl uppercase tracking-wide">{d.genres[g]}</li>)}
          </ul>
          <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div>
              <ShuffleBeat beats={6} />
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={mailto(band, lang)} className="inline-flex items-center gap-2 bg-primary px-7 py-4 font-display text-3xl tracking-wide text-primary-foreground hover:-rotate-2 hover:bg-accent hover:text-accent-foreground">
                  <Mail className="h-6 w-6" aria-hidden="true" /> {b.contact}
                </a>
                {band.website && (
                  <a href={band.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border-2 border-foreground px-7 py-4 font-display text-3xl tracking-wide hover:bg-foreground hover:text-background">
                    <Globe className="h-6 w-6" aria-hidden="true" /> {b.website}
                  </a>
                )}
              </div>
              <p className="mt-3 max-w-lg text-sm text-muted-foreground">{b.contactNote}</p>
            </div>
            <dl className="grid grid-cols-3 border-2 border-foreground bg-background/70 text-center">
              <div className="border-r-2 border-foreground px-4 py-3"><dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{b.members}</dt><dd className="font-display text-5xl">{band.members.count}</dd></div>
              <div className="border-r-2 border-foreground px-4 py-3"><dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{b.setLength}</dt><dd className="whitespace-nowrap pt-2 font-display text-3xl">{loc(band.setLength, lang).split(" (")[0] || "–"}</dd></div>
              <div className="px-4 py-3"><dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">2027</dt><dd className="font-display text-5xl text-accent">{band.availability.length ? <>{months.size}<span className="text-xl">/12</span></> : "–"}</dd></div>
            </dl>
          </div>
        </div>
      </section>
      <Marquee />

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 md:space-y-28 md:px-8 md:py-20">
        {showNote && <p className="border-l-4 border-accent bg-card px-4 py-2 text-sm text-muted-foreground">{b.placeholderNote}</p>}

        <section className="grid gap-6 md:gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <H2 n="01">{b.bio}</H2>
            <p className="text-lg text-foreground/90">{loc(band.shortBio, lang)}</p>
            <div id="long-bio" hidden={!bioOpen} className="mt-4 space-y-4 text-foreground/80">
              {loc(band.longBio, lang).split("\n\n").map((p, i) => <p key={i}>{p}</p>)}
            </div>
            <button type="button" aria-expanded={bioOpen} aria-controls="long-bio" onClick={() => setBioOpen((o) => !o)} className="mt-4 font-display text-xl tracking-wider text-accent hover:text-primary">
              {bioOpen ? b.readLess : b.readMore} {bioOpen ? "↑" : "↓"}
            </button>
          </div>
          <aside className="relative h-fit border-2 border-foreground bg-card p-6" data-reveal>
            <span className="tape -top-3 right-8 rotate-2" aria-hidden="true" />
            <h2 className="mb-4 text-3xl uppercase text-accent">{b.facts}</h2>
            <dl className="space-y-4 text-sm">
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.members}</dt><dd className="mt-1"><span className="font-display text-2xl">{band.members.count}</span> — {loc(band.members.roles, lang)}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.genre}</dt><dd className="mt-1">{band.genres.map((g) => d.genres[g]).join(", ")}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.setLength}</dt><dd className="mt-1">{loc(band.setLength, lang)}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.bestFor}</dt><dd className="mt-1 flex flex-wrap gap-2">{band.venues.map((v) => <span key={v} className="border border-accent px-2 py-0.5 text-xs font-bold uppercase text-accent">{v === "club" ? d.band.clubReady : d.band.festivalReady}</span>)}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.stage}</dt><dd className="mt-1">{loc(band.stageNeeds, lang)}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.compact}</dt><dd className="mt-1">{band.compactSetup ? loc(band.compactSetup, lang) : b.no}</dd></div>
            </dl>
            {band.techRiderUrl && <a href={band.techRiderUrl} download className="mt-6 flex items-center gap-2 border border-accent px-4 py-2 text-sm font-bold text-accent hover:bg-accent hover:text-accent-foreground">
              <Download className="h-4 w-4" aria-hidden="true" /> {b.downloadRider}
            </a>}
          </aside>
        </section>

        <section>
          <H2 n="02">{b.videos}</H2>
          <p className="-mt-4 mb-6 text-xs text-muted-foreground">{b.privacyNote}</p>
          {live.length > 0 && <h3 className="mb-4 text-3xl text-accent">{b.liveVideos}</h3>}
          {live.length > 0 && <div className="grid gap-6 md:grid-cols-2">{live.map((v) => <YouTube key={v.youtubeId} video={v} lang={lang} />)}</div>}
          {studio.length > 0 && (
            <>
              <h3 className="mb-4 mt-6 md:mt-10 text-3xl text-accent">{b.studio}</h3>
              <div className="grid gap-6 md:grid-cols-2">{studio.map((v) => <YouTube key={v.youtubeId} video={v} lang={lang} />)}</div>
            </>
          )}
        </section>

        {band.photos.length > 0 && (
        <section>
          <H2 n="03">{b.gallery}</H2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {band.photos.map((p, i) => (
              <li key={p.id} className={cn(p.orientation === "landscape" && "col-span-2")}>
                <figure>
                  <button type="button" onClick={() => setPhotoIdx(i)} aria-label={`${b.openPhoto}: ${loc(p.caption, lang)}`} className={cn("relative block w-full overflow-hidden", p.orientation === "landscape" ? "aspect-[3/2]" : "aspect-[2/3] md:aspect-[3/4.5]")}>
                    <PlaceholderImage label={`${d.common.placeholder} · ${p.orientation}`} {...(p.src ? { src: p.src } : {})} alt={loc(p.caption, lang)} />
                    {p.live && <span className="absolute bottom-2 left-2 bg-primary px-2 py-0.5 text-xs font-bold uppercase tracking-widest text-primary-foreground">{b.liveShot}</span>}
                  </button>
                  <figcaption className="mt-1.5 text-xs text-muted-foreground">{loc(p.caption, lang)} — {b.photo}: {p.credit}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
          <Dialog open={photoIdx !== null} onOpenChange={(o) => !o && setPhotoIdx(null)}>
            <DialogContent className="max-w-4xl border-border bg-ink p-3" onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
              {current && (
                <>
                  <DialogTitle className="sr-only">{loc(current.caption, lang)}</DialogTitle>
                  <div className={cn("mx-auto w-full", current.orientation === "landscape" ? "aspect-[3/2]" : "aspect-[2/3] max-h-[75vh] w-auto")}>
                    <PlaceholderImage label={`${d.common.placeholder} · hi-res`} {...(current.src ? { src: current.src } : {})} alt={loc(current.caption, lang)} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button type="button" onClick={() => step(-1)} aria-label={b.prev} className="p-2 hover:text-accent"><ChevronLeft /></button>
                    <DialogDescription className="text-center text-xs text-muted-foreground">{loc(current.caption, lang)} — {b.photo}: {current.credit}</DialogDescription>
                    <button type="button" onClick={() => step(1)} aria-label={b.next} className="p-2 hover:text-accent"><ChevronRight /></button>
                  </div>
                </>
              )}
            </DialogContent>
          </Dialog>
        </section>
        )}

        {band.availability.length > 0 && (
        <section>
          <H2 n="04">{b.availability}</H2>
          <p className="-mt-3 mb-6 text-muted-foreground">{b.availabilityIntro}</p>
          <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12">
            {d.months.map((name, i) => {
              const m = i + 1;
              const on = months.has(m);
              const regions = band.availability.filter((w) => m >= w.from && m <= w.to).flatMap((w) => w.regions);
              return (
                <li key={m} className={cn("flex min-h-24 flex-col justify-between border p-2", on ? "border-accent bg-accent text-accent-foreground" : "border-border text-muted-foreground")}>
                  <span className="font-display text-2xl capitalize">{name}</span>
                  {on && <span className="text-[10px] font-bold uppercase leading-tight"><span className="sr-only">{b.available}: </span>{regions.map((r) => REGION_LABEL[r]).join(" · ")}</span>}
                </li>
              );
            })}
          </ol>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><span className="inline-block h-3 w-3 bg-accent" aria-hidden="true" /> {b.available} 2027 · {b.regions}: Poland, Baltics (EE/LV/LT), DACH (DE/AT/CH)</p>
        </section>
        )}

        {(band.quotes.length > 0 || band.festivals.length > 0 || band.awards.length > 0) && (
        <section>
          <H2 n="05">{b.press}</H2>
          {band.placeholder && <p className="-mt-3 mb-6 font-mono text-[11px] uppercase tracking-widest text-accent">{d.common.placeholder}</p>}
          <div className="grid gap-6 md:grid-cols-2">
            {band.quotes.map((q) => (
              <blockquote key={q.source} className="torn bg-foreground p-8 text-ink" data-reveal>
                <p className="font-display text-4xl leading-[0.95] md:text-5xl">{loc(q.text, lang)}</p>
                <footer className="mt-4 text-sm font-bold uppercase tracking-widest text-primary">— {q.source}</footer>
              </blockquote>
            ))}
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {band.festivals.length > 0 && <div><h3 className="mb-2 text-2xl text-accent">{b.festivals}</h3><ul className="list-inside list-disc text-sm text-foreground/85">{band.festivals.map((f) => <li key={f}>{f}</li>)}</ul></div>}
            {band.awards.length > 0 && <div><h3 className="mb-2 text-2xl text-accent">{b.awards}</h3><ul className="list-inside list-disc text-sm text-foreground/85">{band.awards.map((a) => <li key={a}>{a}</li>)}</ul></div>}
          </div>
        </section>
        )}

        {Object.values(band.epk).some(Boolean) && (
        <section>
          <H2 n="06">{b.epk}</H2>
          <p className="-mt-3 mb-6 text-muted-foreground">{b.epkIntro}</p>
          <ul className="flex flex-wrap gap-2">
            {LANGS.map((l) => {
              const href = band.epk[l];
              if (!href) return null;
              return (
                <li key={l}>
                  <a href={href} download hrefLang={HTML_LANG[l]} className={cn("inline-flex items-center gap-2 border px-4 py-2 text-sm font-bold uppercase", l === lang ? "border-accent bg-accent text-accent-foreground" : "border-border hover:border-accent hover:text-accent")}>
                    <Download className="h-4 w-4" aria-hidden="true" /> EPK {l.toUpperCase()}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
        )}

        <ShuffleDivider />
        <section className="relative overflow-hidden bg-primary p-8 text-primary-foreground md:p-14" data-reveal>
          <div className="halftone absolute inset-0 opacity-30" aria-hidden="true" />
          <h2 className="relative text-7xl uppercase leading-[0.85] md:text-9xl">{b.contact}</h2>
          <p className="relative mt-3 max-w-xl">{b.contactNote}</p>
          <a href={mailto(band, lang)} className="relative mt-6 inline-flex items-center gap-2 bg-ink px-6 py-3 font-display text-2xl tracking-wider text-foreground hover:bg-card">
            <Mail className="h-5 w-5" aria-hidden="true" /> {band.contactEmail}
          </a>
        </section>

        <ShareButtons lang={lang} path={`/bands/${band.slug}`} title={`${band.name} — Nordshuffle`} />
      </div>

      <a href={mailto(band, lang)} className="fixed inset-x-4 bottom-4 z-30 flex items-center justify-center gap-2 bg-primary py-3 font-display text-2xl tracking-wider text-primary-foreground shadow-lg md:hidden">
        <Mail className="h-5 w-5" aria-hidden="true" /> {b.contact}
      </a>
    </>
  );
}

/** Privacy-friendly YouTube: nothing loads from YouTube until the visitor presses play. */
function YouTube({ video, lang }: { video: Video; lang: Lang }) {
  const d = t(lang);
  const [on, setOn] = useState(false);
  const title = loc(video.title, lang);
  return (
    <figure>
      <div className="relative aspect-video overflow-hidden border border-border">
        {on ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`}
            title={title}
            loading="lazy"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setOn(true)} className="group absolute inset-0" aria-label={`${d.band.playVideo}: ${title}`}>
            <PlaceholderImage label={video.placeholder ? d.band.videoPlaceholder : "YouTube"} />
            <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110">
              <Play className="ml-1 h-7 w-7" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-sm">{title}{video.placeholder && <span className="ml-2 font-mono text-[10px] uppercase text-accent">ID: {video.youtubeId}</span>}</figcaption>
    </figure>
  );
}
