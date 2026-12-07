import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/pages/HomePage";
import { asLang, t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/$lang/")({
  head: ({ params }) => {
    const lang = asLang(params.lang);
    return pageHead(lang, "/", t(lang).meta.home.title, t(lang).meta.home.desc);
  },
  component: Page,
});

function Page() {
  const { lang } = Route.useParams();
  return <HomePage lang={asLang(lang)} />;
}
