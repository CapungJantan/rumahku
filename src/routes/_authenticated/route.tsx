import { createFileRoute, Outlet, redirect, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Mark, Sheet, TabBar } from "@/components/app/ui";
import { persistSnapshots, restoreSnapshot } from "@/lib/snapshot";
import { homeQuery } from "@/lib/home.functions";
import { toast } from "sonner";
import { Bell, ChevronRight, LogOut } from "lucide-react";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw redirect({ to: "/" });
    restoreSnapshot(context.queryClient, session.user.id);
    persistSnapshots(context.queryClient, session.user.id);
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const router = useRouter();
  const { data } = useQuery(homeQuery());
  const [panel, setPanel] = useState<"none" | "profile" | "alerts">("none");
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);

  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setBusy(false);
      toast.error("Belum bisa keluar. Coba lagi.");
      return;
    }
    setPanel("none");
    setConfirmOut(false);
    setBusy(false);
    await router.navigate({ to: "/", replace: true });
  }

  return (
    <>
      {/* Header Freeze Menetap di Seluruh Halaman */}
      <div className="sticky top-0 z-30 bg-terra text-surface h-16 px-5 flex items-center justify-between gap-3 max-w-[440px] mx-auto">
        <Link to="/beranda" aria-label="Rumahku, ke Beranda" className="flex items-center gap-2 min-w-0">
          <span className="w-10 h-10 shrink-0 rounded-full bg-surface text-terra grid place-items-center shadow-xs">
            <Mark className="w-5 h-5" />
          </span>
          <span className="font-brand text-[20px] font-medium tracking-[-0.01em]">Rumahku</span>
        </Link>
        <button
          type="button"
          onClick={() => { setConfirmOut(false); setPanel("profile"); }}
          aria-label="Buka profil"
          className="w-11 h-11 p-0 shrink-0 grid place-items-center active:scale-95 transition-transform"
        >
          <Avatar name={meName} size={36} ring />
        </button>
      </div>

      <Outlet />

      {/* TabBar Menetap di Bawah */}
      <TabBar />

      {/* Lembar Notifikasi */}
      <Sheet open={panel === "alerts"} onClose={() => setPanel("none")} title="Pengingat & Notifikasi">
        <div className="py-6 text-center text-muted text-[13px]">
          Tidak ada notifikasi baru saat ini.
        </div>
      </Sheet>

      {/* Lembar Profil */}
      <Sheet open={panel === "profile"} onClose={() => { setPanel("none"); setConfirmOut(false); }} title="Profil">
        <div className="space-y-3 pb-2">
          <div className="flex items-center gap-3 bg-sand rounded-[22px] p-4">
            <Avatar name={meName} size={52} />
            <div className="min-w-0">
              <p className="font-semibold text-[15px] break-words">{meName}</p>
              <p className="text-muted text-[12px] mt-0.5 break-words">{familyName}</p>
            </div>
          </div>
          <Btn variant="secondary" className="w-full !justify-start !px-4" onClick={() => { setConfirmOut(false); setPanel("alerts"); }}>
            <Bell size={18} />
            <span className="flex-1 text-left">Notifikasi</span>
            <ChevronRight size={16} />
          </Btn>
          {confirmOut ? (
            <div className="bg-terra/10 rounded-[22px] p-4">
              <p className="text-[13px]">Keluar dari Rumahku? Data keluarga tetap tersimpan dan kamu bisa masuk lagi kapan saja.</p>
              <div className="flex gap-2 mt-3">
                <Btn variant="secondary" className="flex-1 !h-11" onClick={() => setConfirmOut(false)}>Batal</Btn>
                <Btn className="flex-1 !h-11" disabled={busy} onClick={signOut}>{busy ? "Keluar…" : "Ya, Keluar"}</Btn>
              </div>
            </div>
          ) : (
            <Btn variant="secondary" className="w-full" onClick={() => setConfirmOut(true)}>
              <LogOut size={18} />
              Keluar
            </Btn>
          )}
        </div>
      </Sheet>
    </>
  );
}
