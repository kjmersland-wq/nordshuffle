import { createFileRoute } from "@tanstack/react-router";
import { BandsPage } from "@/components/pages/BandsPage";
import { t } from "@/i18n";
import { pageHead } from "@/lib/seo";
import { getPublishedBands, mergeBands } from "@/lib/published-bands";

export const Route = createFileRoute("/bands/")({
  loader: async () => ({ bands: mergeBands(await getPublishedBands()) }),
  head: () => pageHead("en", "/bands", t("en").meta.bands.title, t("en").meta.bands.desc),
  component: Page,
});

function Page() {
  const { bands } = Route.useLoaderData();
  return <BandsPage lang="en" bands={bands} />;
}
