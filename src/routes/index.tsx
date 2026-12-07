import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/pages/HomePage";
import { t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("en", "/", t("en").meta.home.title, t("en").meta.home.desc),
  component: () => <HomePage lang="en" />,
});
