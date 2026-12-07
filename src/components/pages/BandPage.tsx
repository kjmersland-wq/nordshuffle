import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, Mail, Globe, Play } from "lucide-react";
import { type Band, type Video, isFallback, loc } from "@/data/bands";
import { LANGS, fill, t, type Lang } from "@/i18n";
import { availableMonths } from "@/lib/band-filters";
import { LLink } from "@/components/site/LLink";
import { PlaceholderImage } from "@/components/site/PlaceholderImage";
import { ShuffleBeat, ShuffleDivider } from "@/components/site/ShuffleBeat";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const REGION_LABEL = { PL: "Poland", BALTICS: "Baltics", DACH: "DACH" } as const;

function mailto(band: Band, lang: Lang) {
  const d = t(lang).band;
  const q = `subject=${encodeURIComponent(d.mailSubject)}&body=${encodeURIComponent(fill(d.mailBody, { name: band.name }))}`;
  return `mailto:${band.contactEmail}?${q}`;
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-6 text-5xl uppercase">{children}</h2>;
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
      <section className="relative overflow-hidden border-b border-border bg-ember">
        <div className="halftone absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-10 md:pb-20">
          <LLink lang={lang} to="/bands" className="text-sm text-muted-foreground hover:text-accent">← {b.back}</LLink>
          {band.placeholder && (
            <p className="mt-6 block w-fit border border-accent px-2 py-1 font-mono text-[11px] uppercase tracking-widest text-accent">{d.common.placeholder}</p>
          )}
          <ul className="mt-4 flex flex-wrap gap-2">
            {band.genres.map((g) => <li key={g} className="bg-primary px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-primary-foreground">{d.genres[g]}</li>)}
          </ul>
          <h1 className="mt-4 text-6xl uppercase sm:text-7xl md:text-9xl">{band.name}</h1>
          <p className="mt-3 text-lg text-foreground/85">{b.from} {band.hometown}</p>
          <ShuffleBeat className="mt-6" />
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={mailto(band, lang)} className="inline-flex items-center gap-2 bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground hover:bg-accent hover:text-accent-foreground">
              <Mail className="h-5 w-5" aria-hidden="true" /> {b.contact}
            </a>
            {band.website && (
              <a href={band.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border border-foreground/40 px-6 py-3 font-display text-2xl tracking-wider hover:border-accent hover:text-accent">
                <Globe className="h-5 w-5" aria-hidden="true" /> {b.website}
              </a>
            )}
          </div>
          <p className="mt-3 max-w-lg text-sm text-muted-foreground">{b.contactNote}</p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-16">
        {showNote && <p className="border-l-4 border-accent bg-card px-4 py-2 text-sm text-muted-foreground">{b.placeholderNote}</p>}

        <section className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <H2>{b.bio}</H2>
            <p className="text-lg text-foreground/90">{loc(band.shortBio, lang)}</p>
            <div id="long-bio" hidden={!bioOpen} className="mt-4 space-y-4 text-foreground/80">
              {loc(band.longBio, lang).split("\n\n").map((p, i) => <p key={i}>{p}</p>)}
            </div>
            <button type="button" aria-expanded={bioOpen} aria-controls="long-bio" onClick={() => setBioOpen((o) => !o)} className="mt-4 font-display text-xl tracking-wider text-accent hover:text-primary">
              {bioOpen ? b.readLess : b.readMore} {bioOpen ? "↑" : "↓"}
            </button>
          </div>
          <aside className="h-fit border border-border bg-card p-6">
            <h2 className="mb-4 text-3xl uppercase text-accent">{b.facts}</h2>
            <dl className="space-y-4 text-sm">
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.members}</dt><dd className="mt-1"><span className="font-display text-2xl">{band.members.count}</span> — {loc(band.members.roles, lang)}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.genre}</dt><dd className="mt-1">{band.genres.map((g) => d.genres[g]).join(", ")}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.setLength}</dt><dd className="mt-1">{loc(band.setLength, lang)}</dd></div>
              <div><dt className="text-xs uppercase tracking-widest text-muted-foreground">{b.stage}</dt><dd className="mt-1">{loc(band.stageNeeds, lang)}</dd></div>
            </dl>
            <a href={band.techRiderUrl} download className="mt-6 flex items-center gap-2 border border-accent px-4 py-2 text-sm font-bold text-accent hover:bg-accent hover:text-accent-foreground">
              <Download className="h-4 w-4" aria-hidden="true" /> {b.downloadRider}
            </a>
          </aside>
        </section>

        <section>
          <H2>{b.videos}</H2>
          <p className="-mt-4 mb-6 text-xs text-muted-foreground">{b.privacyNote}</p>
          <h3 className="mb-4 text-3xl text-accent">{b.liveVideos}</h3>
          <div className="grid gap-6 md:grid-cols-2">{live.map((v) => <YouTube key={v.youtubeId} video={v} lang={lang} />)}</div>
          {studio.length > 0 && (
            <>
              <h3 className="mb-4 mt-10 text-3xl text-accent">{b.studio}</h3>
              <div className="grid gap-6 md:grid-cols-2">{studio.map((v) => <YouTube key={v.youtubeId} video={v} lang={lang} />)}</div>
            </>
          )}
        </section>

        <section>
          <H2>{b.gallery}</H2>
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

        <section>
          <H2>{b.availability}</H2>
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

        <section>
          <H2>{b.press}</H2>
          {band.placeholder && <p className="-mt-3 mb-6 font-mono text-[11px] uppercase tracking-widest text-accent">{d.common.placeholder}</p>}
          <div className="grid gap-6 md:grid-cols-2">
            {band.quotes.map((q) => (
              <blockquote key={q.source} className="border-l-4 border-primary bg-card p-6">
                <p className="font-display text-3xl leading-tight">{loc(q.text, lang)}</p>
                <footer className="mt-3 text-sm text-muted-foreground">— {q.source}</footer>
              </blockquote>
            ))}
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div><h3 className="mb-2 text-2xl text-accent">{b.festivals}</h3><ul className="list-inside list-disc text-sm text-foreground/85">{band.festivals.map((f) => <li key={f}>{f}</li>)}</ul></div>
            <div><h3 className="mb-2 text-2xl text-accent">{b.awards}</h3><ul className="list-inside list-disc text-sm text-foreground/85">{band.awards.map((a) => <li key={a}>{a}</li>)}</ul></div>
          </div>
        </section>

        <section>
          <H2>{b.epk}</H2>
          <p className="-mt-3 mb-6 text-muted-foreground">{b.epkIntro}</p>
          <ul className="flex flex-wrap gap-2">
            {LANGS.map((l) => {
              const href = band.epk[l];
              if (!href) return null;
              return (
                <li key={l}>
                  <a href={href} download hrefLang={l} className={cn("inline-flex items-center gap-2 border px-4 py-2 text-sm font-bold uppercase", l === lang ? "border-accent bg-accent text-accent-foreground" : "border-border hover:border-accent hover:text-accent")}>
                    <Download className="h-4 w-4" aria-hidden="true" /> EPK {l.toUpperCase()}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>

        <ShuffleDivider />
        <section className="bg-primary p-8 text-primary-foreground md:p-12">
          <h2 className="text-5xl uppercase md:text-6xl">{b.contact}</h2>
          <p className="mt-3 max-w-xl">{b.contactNote}</p>
          <a href={mailto(band, lang)} className="mt-6 inline-flex items-center gap-2 bg-ink px-6 py-3 font-display text-2xl tracking-wider text-foreground hover:bg-card">
            <Mail className="h-5 w-5" aria-hidden="true" /> {band.contactEmail}
          </a>
        </section>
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
