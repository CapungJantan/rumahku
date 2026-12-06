import { createFileRoute } from "@tanstack/react-router";
import { Empty, Header, Screen, TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/kalender")({
  head: () => ({ meta: [{ title: "Kalender · Rumahku" }, { name: "description", content: "Kalender keluarga di Rumahku." }, { property: "og:title", content: "Kalender · Rumahku" }, { property: "og:description", content: "Kalender keluarga di Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Header title="Kalender" />
      <Screen><Empty title="Kalender belum tersedia" text="Halaman ini sedang dibangun." /></Screen>
      <TabBar />
    </div>
  );
}
