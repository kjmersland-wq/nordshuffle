import { createFileRoute } from "@tanstack/react-router";
import { JoinPage } from "@/components/pages/JoinPage";
import { t } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/join")({
  head: () => pageHead("en", "/join", t("en").meta.join.title, t("en").meta.join.desc),
  component: () => <JoinPage lang="en" />,
});
