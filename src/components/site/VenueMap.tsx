import { useMemo, useState } from "react";
import { t, type Lang } from "@/i18n";
import { MAP, MAP_COUNTRIES } from "@/data/map-geo";
import { COVERED_COUNTRIES, venueEmail, venues, type Venue } from "@/data/venues";

// Kart over konsertstedene: ren SVG (landegrenser fra Natural Earth), ingen kartfliser,
// ingen tredjepartskall og ingen sporing. Ett merke per sted; sirkel = festival,
// rombe = klubb, sirkel med ring = begge deler.

const project = (lat: number, lon: number): [number, number] => {
  const l = (lon * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  return [MAP.tx + MAP.k * l, MAP.ty - MAP.k * Math.log(Math.tan(Math.PI / 4 + p / 2))];
};

// Flytter landnavn litt bort fra merkene (i kartets koordinater).
const LABEL_NUDGE: Record<string, [number, number]> = {
  LV: [0, 34],
  CZ: [-6, 42],
  PL: [34, 18],
  CH: [20, 18],
  AT: [-30, 20],
  SK: [40, 22],
};

type Placed = { v: Venue; i: number; x: number; y: number };

/** Sprer merker som ligger oppå hverandre (f.eks. tre klubber i Praha) i en liten ring. */
function place(): Placed[] {
  const pts = venues.map((v, i) => {
    const [x, y] = project(v.lat, v.lon);
    return { v, i, x, y };
  });
  const groups: Placed[][] = [];
  for (const p of pts) {
    const g = groups.find((gr) => gr.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 8));
    if (g) g.push(p);
    else groups.push([p]);
  }
  return groups.flatMap((g) => {
    if (g.length === 1) return g;
    const cx = g.reduce((s, p) => s + p.x, 0) / g.length;
    const cy = g.reduce((s, p) => s + p.y, 0) / g.length;
    return g.map((p, j) => {
      const a = -Math.PI / 2 + (j * 2 * Math.PI) / g.length;
      const r = g.length === 2 ? 12 : 16;
      return { ...p, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    });
  });
}

function Marker({ type, active }: { type: Venue["type"]; active: boolean }) {
  const cls = active ? "fill-foreground" : type === "club" ? "fill-accent" : "fill-primary";
  const stroke = "stroke-ink";
  if (type === "club")
    return (
      <rect
        x={-8}
        y={-8}
        width={16}
        height={16}
        transform="rotate(45)"
        className={`${cls} ${stroke}`}
        strokeWidth={3}
      />
    );
  return (
    <>
      {type === "both" && (
        <circle
          r={14}
          fill="none"
          className={active ? "stroke-foreground" : "stroke-accent"}
          strokeWidth={3}
        />
      )}
      <circle r={9} className={`${cls} ${stroke}`} strokeWidth={3} />
    </>
  );
}

export function VenueMap({ lang }: { lang: Lang }) {
  const d = t(lang);
  const m = d.map;
  const placed = useMemo(place, []);
  const [hover, setHover] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const label = (v: Venue) => `${v.name}, ${d.countries[v.country]}`;
  const typeLabel = (v: Venue) => d.bands.venueOpts[v.type];
  const selected = sel === null ? null : venues[sel];
  const tip = hover ?? sel;
  const tipAt = tip === null ? null : placed.find((p) => p.i === tip);
  const byCountry = COVERED_COUNTRIES.map(
    (c) => [c, venues.map((v, i) => ({ v, i })).filter(({ v }) => v.country === c)] as const,
  ).filter(([, l]) => l.length);

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10">
      <div className="relative border-2 border-foreground bg-ink">
        <svg
          viewBox={`0 0 ${MAP.width} ${MAP.height}`}
          className="block h-auto w-full"
          role="img"
          aria-label={m.label}
        >
          {MAP_COUNTRIES.map((c, i) => (
            <path
              key={i}
              d={c.d}
              className={
                c.code
                  ? "fill-foreground/[0.13] stroke-foreground/45"
                  : "fill-foreground/[0.04] stroke-foreground/15"
              }
              strokeWidth={c.code ? 1.4 : 0.8}
              strokeLinejoin="round"
            />
          ))}
          {MAP_COUNTRIES.filter((c) => c.label).map((c) => (
            <text
              key={c.code}
              x={c.label![0] + (LABEL_NUDGE[c.code]?.[0] ?? 0)}
              y={c.label![1] + (LABEL_NUDGE[c.code]?.[1] ?? 0)}
              textAnchor="middle"
              className="pointer-events-none fill-foreground/40 font-display uppercase max-sm:hidden"
              fontSize={c.code === "DE" || c.code === "PL" ? 34 : 22}
              letterSpacing="0.12em"
            >
              {d.countries[c.code as keyof typeof d.countries]}
            </text>
          ))}
          {placed.map(({ v, i, x, y }) => (
            <g
              key={i}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              role="button"
              tabIndex={0}
              aria-label={`${label(v)} · ${typeLabel(v)}`}
              aria-pressed={sel === i}
              className="cursor-pointer outline-none [&:focus-visible_circle:last-child]:stroke-foreground"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => setSel(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSel(i);
                }
              }}
            >
              <circle r={22} fill="transparent" />
              <Marker type={v.type} active={sel === i || hover === i} />
            </g>
          ))}
        </svg>
        {tipAt && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+14px)] whitespace-nowrap border-2 border-foreground bg-background px-2.5 py-1 text-xs font-bold uppercase tracking-wide"
            style={{
              left: `${(tipAt.x / MAP.width) * 100}%`,
              top: `${(tipAt.y / MAP.height) * 100}%`,
            }}
            aria-hidden="true"
          >
            {label(tipAt.v)} <span className="text-muted-foreground">· {typeLabel(tipAt.v)}</span>
          </div>
        )}
        <ul
          className="flex flex-wrap gap-x-5 gap-y-2 border-t-2 border-foreground px-4 py-3 text-xs font-bold uppercase tracking-widest"
          aria-hidden="true"
        >
          <li className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="-10 -10 20 20">
              <circle r={7} className="fill-primary" />
            </svg>
            {d.bands.venueOpts.festival}
          </li>
          <li className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="-10 -10 20 20">
              <rect
                x={-6}
                y={-6}
                width={12}
                height={12}
                transform="rotate(45)"
                className="fill-accent"
              />
            </svg>
            {d.bands.venueOpts.club}
          </li>
          <li className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="-12 -12 24 24">
              <circle r={10} fill="none" className="stroke-accent" strokeWidth={2.5} />
              <circle r={6} className="fill-primary" />
            </svg>
            {d.bands.venueOpts.club} / {d.bands.venueOpts.festival}
          </li>
        </ul>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <div className="min-h-[13rem] border-2 border-foreground p-6" aria-live="polite">
          {selected ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-4xl uppercase leading-[0.9] md:text-5xl">{selected.name}</h3>
                <button
                  type="button"
                  onClick={() => setSel(null)}
                  className="shrink-0 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary"
                >
                  {m.close} ✕
                </button>
              </div>
              <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-sm">
                <dt className="uppercase tracking-widest text-muted-foreground">{m.city}</dt>
                <dd>{selected.city}</dd>
                <dt className="uppercase tracking-widest text-muted-foreground">{m.country}</dt>
                <dd>{d.countries[selected.country]}</dd>
                <dt className="uppercase tracking-widest text-muted-foreground">{m.type}</dt>
                <dd>{typeLabel(selected)}</dd>
                <dt className="uppercase tracking-widest text-muted-foreground">{m.email}</dt>
                <dd className="break-all">
                  {venueEmail(selected) ? (
                    <a className="text-accent underline-offset-4 hover:text-primary hover:underline" href={`mailto:${venueEmail(selected)}`}>
                      {venueEmail(selected)}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">{m.noEmail}</span>
                  )}
                </dd>
                {selected.web && (
                  <>
                    <dt className="uppercase tracking-widest text-muted-foreground">{m.web}</dt>
                    <dd className="break-all">
                      <a className="text-accent underline-offset-4 hover:text-primary hover:underline" href={selected.web} target="_blank" rel="noopener noreferrer">
                        {selected.web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                      </a>
                    </dd>
                  </>
                )}
              </dl>
            </>
          ) : (
            <p className="text-lg text-muted-foreground">{m.hint}</p>
          )}
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-accent">{m.list}</p>
          <ul className="max-h-[24rem] space-y-4 overflow-y-auto pr-2">
            {byCountry.map(([c, list]) => (
              <li key={c}>
                <p className="font-display text-xl uppercase tracking-wide">{d.countries[c]}</p>
                <ul className="mt-1 space-y-0.5">
                  {list.map(({ v, i }) => (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => setSel(i)}
                        onMouseEnter={() => setHover(i)}
                        onMouseLeave={() => setHover(null)}
                        aria-pressed={sel === i}
                        className={`w-full text-left text-sm transition-colors hover:text-primary ${sel === i ? "text-primary" : "text-foreground/85"}`}
                      >
                        {v.name}{" "}
                        <span className="text-muted-foreground">
                          · {v.city} · {typeLabel(v)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
