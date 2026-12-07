import type { Lang } from "./config";
import type { Dict } from "./types";
import { en } from "./en";
import { pl } from "./pl";
import { et } from "./et";
import { lv } from "./lv";
import { lt } from "./lt";
import { de } from "./de";
import { no } from "./no";

export const DICTS: Record<Lang, Dict> = { en, pl, et, lv, lt, de, no };
export const t = (lang: Lang): Dict => DICTS[lang];
export * from "./config";
export type { Dict } from "./types";
