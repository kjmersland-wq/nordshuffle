export const LANGS = ["en", "pl", "et", "lv", "lt", "de", "no"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";
// Absolute site origin used for canonical/hreflang URLs.
export const SITE_URL = "https://www.nordshuffle.com";

export const OG_LOCALE: Record<Lang, string> = {
  en: "en_GB",
  pl: "pl_PL",
  et: "et_EE",
  lv: "lv_LV",
  lt: "lt_LT",
  de: "de_DE",
  no: "nb_NO",
};

/** BCP 47 tag for <html lang> and hreflang (URL code "no" = Norwegian Bokmål "nb"). */
export const HTML_LANG: Record<Lang, string> = { en: "en", pl: "pl", et: "et", lv: "lv", lt: "lt", de: "de", no: "nb" };

export function isLang(v: string | undefined): v is Lang {
  return !!v && (LANGS as readonly string[]).includes(v);
}

export function asLang(v: string | undefined): Lang {
  return isLang(v) ? v : DEFAULT_LANG;
}

/** Lang-neutral path ("/bands") -> localized path ("/pl/bands"). */
export function localePath(lang: Lang, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (lang === "en") return clean;
  return clean === "/" ? `/${lang}` : `/${lang}${clean}`;
}

/** Split a pathname into its language and the lang-neutral rest. */
export function splitPath(pathname: string): { lang: Lang; rest: string } {
  const parts = pathname.split("/").filter(Boolean);
  const first = parts[0];
  if (isLang(first) && first !== "en") {
    const rest = "/" + parts.slice(1).join("/");
    return { lang: first, rest };
  }
  return { lang: "en", rest: pathname || "/" };
}

export function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}
