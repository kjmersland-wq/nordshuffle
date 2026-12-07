## Nordshuffle architecture
- i18n: English at `/`, other languages under `/$lang` (pl, et, lv, lt, de, no); URL code `no` maps to `nb` for html lang/hreflang via `HTML_LANG` (plus an extra `no` alternate). Each page exists as a static English route file plus a `$lang.*` twin rendering the same page component from `src/components/pages/`. Why: static English URLs without an optional prefix clashing with `/`.
- All UI strings live in `src/i18n/<lang>.ts` typed by `Dict` in `src/i18n/types.ts`; add a key to every language. Why: TypeScript catches a missing translation.
- Bands come only from `src/data/bands.ts`; text fields are `Localized` (en required, others fall back). Why: adding a band is one data edit.
- Internal links use `LLink` (lang + lang-neutral path); page heads use `pageHead()` in `src/lib/seo.ts` for canonical + hreflang. Why: keeps every language consistent.
- Forms are front-end only (TODO in JoinPage) until a backend is approved. YouTube embeds are click-to-load youtube-nocookie. Why: owner's draft rules — no backend, no tracking.
- Motion: CSS keyframes plus one IntersectionObserver/rAF hook (`src/hooks/use-motion.ts`, `data-reveal`, `data-parallax`); no animation libraries, and every effect is switched off under prefers-reduced-motion. Why: owner wants bold motion but a fast, accessible site.
- Share buttons: `ShareButtons` builds plain share URLs from `SITE_URL + localePath()` (no SDKs); Messenger uses `fb-messenger://` because its web dialog needs a Facebook app id. Why: owner's no-tracking rule.
- Responsive: headings wrap long compounds (base `overflow-wrap`/`hyphens`), display type uses clamp() caps, hero content capped at 96rem; check new pages for sideways scroll at 320px. Why: seven languages with long words.
