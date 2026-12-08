import { useLocation } from "@tanstack/react-router";
import { LogoMark } from "./LogoMark";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { HTML_LANG, LANGS, localePath, splitPath, t } from "@/i18n";
import { LLink } from "./LLink";
import { Link } from "@tanstack/react-router";

export function Header() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const { lang, rest } = splitPath(pathname);
  const d = t(lang);
  const [open, setOpen] = useState(false);
  const nav = [
    { to: "/bands", label: d.nav.bands },
    { to: "/about", label: d.nav.about },
    { to: "/join", label: d.nav.join },
  ];

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-foreground">
        {d.nav.skip}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <LLink lang={lang} to="/" className="flex items-center gap-2.5 font-display text-3xl tracking-tight text-foreground" onClick={() => setOpen(false)}>
          <LogoMark className="h-[0.7em] w-auto" />
          <span>NORD<span className="text-primary">SHUFFLE</span></span>
        </LLink>
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
          {nav.map((n) => (
            <LLink key={n.to} lang={lang} to={n.to} className="font-display text-xl tracking-wider text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-accent" }}>
              {n.label}
            </LLink>
          ))}
          <LangSwitcher current={lang} rest={rest} label={d.nav.language} />
        </nav>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center md:hidden"
          aria-expanded={open}
          aria-label={open ? d.nav.close : d.nav.menu}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
      {open && (
        <nav className="fixed inset-x-0 bottom-0 top-16 z-50 flex flex-col justify-between overflow-y-auto bg-ink px-4 pb-10 pt-6 md:hidden" aria-label="Main">
          <div className="halftone pointer-events-none absolute inset-0 opacity-15" aria-hidden="true" />
          <div className="relative">
          {[{ to: "/", label: d.nav.home }, ...nav].map((n, i) => (
            <LLink key={n.to} lang={lang} to={n.to} onClick={() => setOpen(false)} className="flex items-baseline gap-3 border-b border-border py-2 font-display text-6xl uppercase sm:text-7xl leading-none tracking-tight hover:text-primary">
              <span className="text-base text-accent">0{i + 1}</span>{n.label}
            </LLink>
          ))}
          </div>
          <div className="relative mt-8">
            <LangSwitcher current={lang} rest={rest} label={d.nav.language} onPick={() => setOpen(false)} big />
          </div>
        </nav>
      )}
    </>
  );
}

function LangSwitcher({ current, rest, label, onPick, big }: { current: (typeof LANGS)[number]; rest: string; label: string; onPick?: () => void; big?: boolean }) {
  return (
    <ul className="flex flex-wrap items-center gap-1" aria-label={label}>
      {LANGS.map((l) => (
        <li key={l}>
          <Link
            to={localePath(l, rest) as "/"}
            hrefLang={HTML_LANG[l]}
            lang={HTML_LANG[l]}
            onClick={onPick}
            aria-current={l === current ? "true" : undefined}
            title={t(l).langName}
            className={
              (big ? "inline-flex min-h-11 min-w-11 items-center justify-center border border-border text-sm " : "inline-block min-w-8 px-1.5 py-1 text-xs ") + "text-center font-bold uppercase tracking-wider transition-colors " +
              (l === current ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")
            }
          >
            {l}
          </Link>
        </li>
      ))}
    </ul>
  );
}
