import { HTML_LANG, LANGS, OG_LOCALE, SITE_URL, localePath, type Lang } from "@/i18n/config";

/** Per-page head: title, description, og tags, canonical and hreflang alternates. */
export function pageHead(lang: Lang, path: string, title: string, desc: string, type = "website") {
  const url = SITE_URL + localePath(lang, path);
  return {
    meta: [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:locale", content: OG_LOCALE[lang] },
      { name: "twitter:card", content: "summary_large_image" },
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
