import { createFileRoute } from "@tanstack/react-router";
import { Empty, Header, Screen, TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/keluarga")({
  head: () => ({ meta: [{ title: "Keluarga · Rumahku" }, { name: "description", content: "Keluarga keluarga di Rumahku." }, { property: "og:title", content: "Keluarga · Rumahku" }, { property: "og:description", content: "Keluarga keluarga di Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Header title="Keluarga" />
      <Screen><Empty title="Keluarga belum tersedia" text="Halaman ini sedang dibangun." /></Screen>
      <TabBar />
    </div>
  );
}
