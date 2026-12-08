const WORDS = ["NORDSHUFFLE", "NORWEGIAN BLUES", "AMERICANA & ROOTS", "JAZZ", "POLAND", "ESTONIA", "LATVIA", "LITHUANIA", "CZECHIA", "SLOVAKIA", "DACH"];

export function Marquee({ reverse = false, outline = false }: { reverse?: boolean; outline?: boolean }) {
  const row = WORDS.flatMap((w, i) => [
    <span key={`w${i}`} className={outline ? "text-outline" : ""}>{w}</span>,
    <span key={`d${i}`} className="text-primary" aria-hidden="true">●</span>,
  ]);
  return (
    <div className="marquee overflow-hidden border-y-2 border-foreground bg-ink py-3" aria-label={WORDS.join(" • ")} role="marquee">
      <div className="marquee-track font-display text-4xl tracking-tight md:text-6xl" style={reverse ? { animationDirection: "reverse" } : undefined} aria-hidden="true">
        {[0, 1].map((k) => <div key={k} className="flex shrink-0 items-center gap-6 pr-6">{row}</div>)}
      </div>
    </div>
  );
}

export function Kinetic({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={`kinetic ${className ?? ""}`} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden="true">
          <span style={{ animationDelay: `${delay + i * 0.09}s` }}>{w}&nbsp;</span>
        </span>
      ))}
    </span>
  );
}

export function SectionNum({ n, label }: { n: string; label: string }) {
  return (
    <div className="mb-8 flex items-end gap-4 border-b-2 border-foreground pb-3" data-reveal>
      <span className="font-display text-7xl leading-none text-outline-accent md:text-9xl">{n}</span>
      <span className="pb-2 text-xs font-bold uppercase tracking-[0.35em] text-accent">{label}</span>
    </div>
  );
}
