import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/pages/AboutPage";
import { asLang, t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/$lang/about")({
  head: ({ params }) => {
    const lang = asLang(params.lang);
    return pageHead(lang, "/about", t(lang).meta.about.title, t(lang).meta.about.desc);
  },
  component: Page,
});

function Page() {
  const { lang } = Route.useParams();
  return <AboutPage lang={asLang(lang)} />;
}
