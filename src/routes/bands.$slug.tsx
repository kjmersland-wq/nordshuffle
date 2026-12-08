import { createFileRoute, notFound } from "@tanstack/react-router";
import { BandPage } from "@/components/pages/BandPage";
import { getBand } from "@/data/bands";
import { getPublishedBands } from "@/lib/published-bands";
import { fill, t } from "@/i18n";
import { pageHead } from "@/lib/seo";
import { RouteMessage } from "@/components/site/RouteMessage";

export const Route = createFileRoute("/bands/$slug")({
  loader: async ({ params }) => {
    const band = getBand(params.slug) ?? (await getPublishedBands()).find((b) => b.slug === params.slug);
    if (!band) throw notFound();
    return { band };
  },
  head: ({ params, loaderData }) => {
    const lang = "en" as const;
    const d = t(lang);
    if (!loaderData) return { meta: [{ title: d.band.notFound }, { name: "robots", content: "noindex" }] };
    const vars = { name: loaderData.band.name, town: loaderData.band.hometown };
    return pageHead(lang, `/bands/${params.slug}`, fill(d.meta.band.title, vars), fill(d.meta.band.desc, vars), "profile");
  },
  component: Page,
  notFoundComponent: () => <RouteMessage kind="notFound" />,
  errorComponent: () => <RouteMessage kind="error" />,
});

function Page() {
  const { band } = Route.useLoaderData();
  return <BandPage band={band} lang="en" />;
}
