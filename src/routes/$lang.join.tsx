import { createFileRoute } from "@tanstack/react-router";
import { JoinPage } from "@/components/pages/JoinPage";
import { asLang, t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/$lang/join")({
  head: ({ params }) => {
    const lang = asLang(params.lang);
    return pageHead(lang, "/join", t(lang).meta.join.title, t(lang).meta.join.desc);
  },
  component: Page,
});

function Page() {
  const { lang } = Route.useParams();
  return <JoinPage lang={asLang(lang)} />;
}
