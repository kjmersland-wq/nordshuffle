import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { isLang } from "@/i18n";

// Language prefix layout: /pl, /et, /lv, /lt, /de. English lives at the root.
export const Route = createFileRoute("/$lang")({
  beforeLoad: ({ params }) => {
    if (!isLang(params.lang) || params.lang === "en") throw notFound();
  },
  component: () => <Outlet />,
});
