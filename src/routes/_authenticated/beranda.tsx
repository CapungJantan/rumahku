import { createFileRoute } from "@tanstack/react-router";
import { Empty, Header, Screen, TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/beranda")({
  head: () => ({ meta: [{ title: "Beranda · Rumahku" }, { name: "description", content: "Beranda keluarga di Rumahku." }, { property: "og:title", content: "Beranda · Rumahku" }, { property: "og:description", content: "Beranda keluarga di Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Header title="Beranda" />
      <Screen><Empty title="Beranda belum tersedia" text="Halaman ini sedang dibangun." /></Screen>
      <TabBar />
    </div>
  );
}
