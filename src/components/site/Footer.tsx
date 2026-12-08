import { useLocation, Link } from "@tanstack/react-router";
import { LogoMark } from "./LogoMark";
import { HTML_LANG, LANGS, localePath, splitPath, t } from "@/i18n";
import { LLink } from "./LLink";
import { ShuffleDivider } from "./ShuffleBeat";

export function Footer() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const { lang, rest } = splitPath(pathname);
  const d = t(lang);
  return (
    <footer className="mt-12 border-t border-border bg-ink pb-24 pt-10 md:mt-24 md:pb-10">
      <div className="mx-auto max-w-6xl px-4">
        <ShuffleDivider className="mb-10" />
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="flex items-center gap-3 font-display text-4xl"><LogoMark className="h-[0.7em] w-auto" /><span>NORD<span className="text-primary">SHUFFLE</span></span></p>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{d.footer.line}</p>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{d.footer.contact}</p>
            <ul className="space-y-1 text-sm">
              <li><LLink lang={lang} to="/join" className="hover:text-accent">{d.nav.join}</LLink></li>
              <li><LLink lang={lang} to="/about" className="hover:text-accent">{d.nav.about}</LLink></li>
              <li><LLink lang={lang} to="/bands" className="hover:text-accent">{d.nav.bands}</LLink></li>
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{d.footer.languages}</p>
            <ul className="grid grid-cols-2 gap-1 text-sm">
              {LANGS.map((l) => (
                <li key={l}>
                  <Link to={localePath(l, rest) as "/"} hrefLang={HTML_LANG[l]} lang={HTML_LANG[l]} className="hover:text-accent">{t(l).langName}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-6 md:mt-10 flex flex-col gap-1 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>{d.footer.copyright}</p>
          <p className="flex items-center gap-3">
            <span>{d.footer.draft}</span>
            {/* Plain <a>: /admin is served by the Worker, not the router, so it needs a full page load. */}
            <a
              href="/admin"
              rel="nofollow"
              aria-label="Admin"
              className="inline-flex items-center gap-1 text-muted-foreground/60 transition-colors hover:text-muted-foreground"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span>Admin</span>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
