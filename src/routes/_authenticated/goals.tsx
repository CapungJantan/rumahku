import { createFileRoute } from "@tanstack/react-router";
import { Empty, Header, Screen, TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({ meta: [{ title: "Goals · Rumahku" }, { name: "description", content: "Goals keluarga di Rumahku." }, { property: "og:title", content: "Goals · Rumahku" }, { property: "og:description", content: "Goals keluarga di Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Header title="Goals" />
      <Screen><Empty title="Goals belum tersedia" text="Halaman ini sedang dibangun." /></Screen>
      <TabBar />
    </div>
  );
}
