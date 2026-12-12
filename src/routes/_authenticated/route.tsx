import { createFileRoute, Outlet, redirect, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Mark, Sheet, TabBar } from "@/components/app/ui";
import { persistSnapshots, restoreSnapshot } from "@/lib/snapshot";
import { homeQuery } from "@/lib/home.functions";
import { toast } from "sonner";
import { Bell, ChevronRight, LogOut } from "lucide-react";

// Urutan tab dari kiri ke kanan
const MAIN_TABS = ["/beranda", "/keuangan", "/kalender", "/keluarga", "/goals"] as const;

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
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const { data } = useQuery(homeQuery());
  const [panel, setPanel] = useState<"none" | "profile" | "alerts">("none");
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);

  // Menyimpan posisi sentuhan awal
  const touchRef = useRef<{ startX: number; startY: number; ignore: boolean }>({
    startX: 0,
    startY: 0,
    ignore: false,
  });

  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";

  // Saat jari mulai menyentuh layar
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;

    // Jangan geser halaman jika jari menyentuh carousel dompet, tombol, input, atau sheet aktif
    const target = e.target as HTMLElement | null;
    const isInteractive = target?.closest(
      '.overflow-x-auto, input, textarea, select, button, [role="dialog"], [data-swipe-ignore="true"]'
    );

    touchRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      ignore: Boolean(isInteractive),
    };
  };

  // Saat jari diangkat dari layar
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchRef.current.ignore) return;
    const touch = e.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchRef.current.startX;
    const deltaY = touch.clientY - touchRef.current.startY;

    // Validasi geseran:
    // 1. Jarak geser horizontal minimal 60px
    // 2. Gerakan horizontal harus 1.5x lebih dominan daripada gerakan vertikal (agar scroll atas-bawah tidak memicu pindah tab)
    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      const currentIdx = MAIN_TABS.findIndex(
        (tab) => currentPath === tab || currentPath.startsWith(tab + "/")
      );
      if (currentIdx === -1) return; // Mengabaikan jika sedang di sub-halaman seperti /utang

      if (deltaX < -60 && currentIdx < MAIN_TABS.length - 1) {
        // Usap ke KIRI -> Maju ke tab berikutnya (misal: Beranda ➔ Keuangan)
        const nextTab = MAIN_TABS[currentIdx + 1];
        if (nextTab) router.navigate({ to: nextTab });
      } else if (deltaX > 60 && currentIdx > 0) {
        // Usap ke KANAN -> Mundur ke tab sebelumnya (misal: Keuangan ➔ Beranda)
        const prevTab = MAIN_TABS[currentIdx - 1];
        if (prevTab) router.navigate({ to: prevTab });
      }
    }
  };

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
      <div className="fixed top-0 inset-x-0 z-[60] bg-terra text-surface h-16 px-5 flex items-center justify-between gap-3 max-w-[440px] mx-auto shadow-xs">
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

      {/* Area Konten Utama yang Merespons Usapan Layar (diberi pt-16 agar pas di bawah header fixed) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="pt-16 min-h-[calc(100vh-4rem)]"
      >
        <Outlet />
      </div>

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
