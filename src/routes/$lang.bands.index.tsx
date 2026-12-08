import { createFileRoute } from "@tanstack/react-router";
import { BandsPage } from "@/components/pages/BandsPage";
import { asLang, t } from "@/i18n";
import { pageHead } from "@/lib/seo";
import { getPublishedBands, mergeBands } from "@/lib/published-bands";

export const Route = createFileRoute("/$lang/bands/")({
  loader: async () => ({ bands: mergeBands(await getPublishedBands()) }),
  head: ({ params }) => {
    const lang = asLang(params.lang);
    return pageHead(lang, "/bands", t(lang).meta.bands.title, t(lang).meta.bands.desc);
  },
  component: Page,
});

function Page() {
  const { lang } = Route.useParams();
  const { bands } = Route.useLoaderData();
  return <BandsPage lang={asLang(lang)} bands={bands} />;
}
