import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { saveInvite } from "@/lib/invite";

export const Route = createFileRoute("/gabung")({
  validateSearch: z.object({ kode: z.string().optional() }),
  head: () => ({ meta: [{ title: "Gabung keluarga · Ruma" }, { name: "description", content: "Gabung ke ruang keluarga di Ruma dengan kode undangan." }, { property: "og:title", content: "Gabung keluarga di Ruma" }, { property: "og:description", content: "Kamu diundang bergabung ke ruang keluarga di Ruma." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Gabung,
});
function Gabung() {
  const { kode } = Route.useSearch();
  const navigate = useNavigate();
  useEffect(() => {
    if (kode) saveInvite(kode);
    navigate({ to: "/beranda", replace: true });
  }, [kode, navigate]);
  return <p className="p-8 text-center text-muted">Membuka undangan…</p>;
}
