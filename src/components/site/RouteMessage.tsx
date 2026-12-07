import { useLocation } from "@tanstack/react-router";
import { splitPath, t } from "@/i18n";
import { LLink } from "./LLink";

export function RouteMessage({ kind }: { kind: "notFound" | "error" }) {
  const pathname = useLocation({ select: (l) => l.pathname });
  const { lang } = splitPath(pathname);
  const d = t(lang);
  return (
    <div className="mx-auto max-w-xl px-4 py-12 md:py-24 text-center">
      <h1 className="text-6xl uppercase">{kind === "notFound" ? d.band.notFound : d.common.notFoundTitle}</h1>
      <p className="mt-3 text-muted-foreground">{d.common.notFoundBody}</p>
      <LLink lang={lang} to="/bands" className="mt-6 inline-block bg-primary px-5 py-2 font-display text-xl tracking-wider text-primary-foreground">{d.band.back}</LLink>
    </div>
  );
}
