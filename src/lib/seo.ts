import { HTML_LANG, LANGS, OG_LOCALE, SITE_URL, localePath, type Lang } from "@/i18n/config";
import { t } from "@/i18n";

/** Delingsbilde per språk (public/og/og-<lang>.jpg, 1200 × 630, laget med scripts/brand/og.mjs). */
export const ogImage = (lang: Lang): string => `${SITE_URL}/og/og-${lang}.jpg`;

/** Per-page head: title, description, og tags, canonical and hreflang alternates. */
export function pageHead(lang: Lang, path: string, title: string, desc: string, type = "website") {
  const url = SITE_URL + localePath(lang, path);
  const image = ogImage(lang);
  const alt = t(lang).meta.home.title;
  return {
    meta: [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:locale", content: OG_LOCALE[lang] },
      { property: "og:image", content: image },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: alt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: image },
      { name: "twitter:image:alt", content: alt },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: desc },
    ],
    links: [
      { rel: "canonical", href: url },
      ...LANGS.map((l) => ({ rel: "alternate", hrefLang: HTML_LANG[l], href: SITE_URL + localePath(l, path) })),
      { rel: "alternate", hrefLang: "no", href: SITE_URL + localePath("no", path) },
      { rel: "alternate", hrefLang: "x-default", href: SITE_URL + localePath("en", path) },
    ],
  };
}
