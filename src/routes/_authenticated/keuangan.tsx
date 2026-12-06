import { createFileRoute } from "@tanstack/react-router";
import { Empty, Header, Screen, TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/keuangan")({
  head: () => ({ meta: [{ title: "Keuangan · Rumahku" }, { name: "description", content: "Keuangan keluarga di Rumahku." }, { property: "og:title", content: "Keuangan · Rumahku" }, { property: "og:description", content: "Keuangan keluarga di Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Header title="Keuangan" />
      <Screen><Empty title="Keuangan belum tersedia" text="Halaman ini sedang dibangun." /></Screen>
      <TabBar />
    </div>
  );
}
