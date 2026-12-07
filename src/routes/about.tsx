import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/pages/AboutPage";
import { t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => pageHead("en", "/about", t("en").meta.about.title, t("en").meta.about.desc),
  component: () => <AboutPage lang="en" />,
});
