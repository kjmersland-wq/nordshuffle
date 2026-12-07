import { Link } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { localePath, type Lang } from "@/i18n/config";

type Props = Omit<ComponentProps<typeof Link>, "to" | "params"> & { lang: Lang; to: string };

/** Link to a lang-neutral path ("/bands") in the given language. */
export function LLink({ lang, to, ...rest }: Props) {
  // Localized paths are built at runtime ("/pl/bands"); every one matches a route file.
  return <Link {...rest} to={localePath(lang, to) as "/"} />;
}
