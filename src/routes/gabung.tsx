import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

export const Route = createFileRoute("/gabung")({
  validateSearch: z.object({ kode: z.string().optional() }),
  head: () => ({ meta: [{ title: "Gabung keluarga · Rumahku" }, { name: "description", content: "Gabung ke ruang keluarga di Rumahku dengan kode undangan." }, { property: "og:title", content: "Gabung keluarga di Rumahku" }, { property: "og:description", content: "Kamu diundang bergabung ke ruang keluarga di Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Gabung,
});
function Gabung() {
  const { kode } = Route.useSearch();
  const navigate = useNavigate();
  useEffect(() => {
    if (kode) sessionStorage.setItem("rumahku-invite", kode.toUpperCase());
    navigate({ to: "/beranda", replace: true });
  }, [kode, navigate]);
  return <p className="p-8 text-center text-muted">Membuka undangan…</p>;
}
