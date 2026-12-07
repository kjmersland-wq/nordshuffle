import { createFileRoute } from "@tanstack/react-router";
import { BandsPage } from "@/components/pages/BandsPage";
import { t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/bands/")({
  head: () => pageHead("en", "/bands", t("en").meta.bands.title, t("en").meta.bands.desc),
  component: () => <BandsPage lang="en" />,
});
