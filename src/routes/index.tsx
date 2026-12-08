import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Mark } from "@/components/app/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rumahku — Keuangan & Keluarga dalam satu rumah" },
      { name: "description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Rumahku." },
      { property: "og:title", content: "Rumahku — Keuangan & Keluarga" },
      { property: "og:description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Rumahku." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // Client-only so the saved sign-in can be read before anything paints.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/beranda", replace: true });
  },
  component: Welcome,
});

function Welcome() {
  return (
    <div className="min-h-screen mx-auto max-w-[440px] flex flex-col px-6 py-10">
      <div className="flex items-center gap-1.5"><Mark className="w-5 h-5 text-terra" /><span className="font-brand text-[18px] font-medium">Rumahku</span></div>
      <div className="flex-1 flex flex-col justify-center">
        <div className="bg-terra text-surface rounded-[28px] p-7">
          <Mark className="w-12 h-12 mb-6 opacity-90" />
          <h1 className="font-display font-semibold text-[34px] leading-[1.1]">Satu rumah untuk keuangan & keluarga.</h1>
          <p className="mt-3 opacity-85 text-[15px]">Catat pemasukan dan pengeluaran, atur agenda dan tugas, dan kejar goals keluarga bersama-sama.</p>
        </div>
      </div>
      <div className="space-y-3">
        <Link to="/auth" className="w-full h-12 rounded-full bg-terra text-surface font-semibold flex items-center justify-center">Masuk atau daftar</Link>
        <p className="text-center text-muted text-[13px]">Punya kode undangan? Masuk dulu, lalu pilih “Gabung keluarga”.</p>
      </div>
    </div>
  );
}
