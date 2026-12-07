import { createFileRoute } from "@tanstack/react-router";
import { BandsPage } from "@/components/pages/BandsPage";
import { asLang, t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/$lang/bands/")({
  head: ({ params }) => {
    const lang = asLang(params.lang);
    return pageHead(lang, "/bands", t(lang).meta.bands.title, t(lang).meta.bands.desc);
  },
  component: Page,
});

function Page() {
  const { lang } = Route.useParams();
  return <BandsPage lang={asLang(lang)} />;
}
