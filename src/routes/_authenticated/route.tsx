import { Wordmark } from "@/components/app/wordmark";
import { createFileRoute, Navigate, Outlet, redirect, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Mark, Sheet, TabBar } from "@/components/app/ui";
import { QuickCatat } from "@/components/app/quick-catat";
import { persistSnapshots, restoreSnapshot } from "@/lib/snapshot";
import { useScrollState } from "@/lib/use-scroll-state";
import { shellQuery } from "@/lib/home.functions";
import { toast } from "sonner";
import { 
  Settings, 
  RefreshCw, 
  LogOut 
} from "lucide-react";

// Sub menu Keuangan: geser ke kanan untuk kembali ke laman sebelumnya
const FINANCE_PAGES = ["/transaksi", "/dompet", "/anggaran", "/utang", "/wishlist", "/goals", "/cicilan", "/laporan", "/aset"];

// Urutan tab dari kiri ke kanan
const MAIN_TABS = ["/beranda", "/keuangan", "/kalender", "/keluarga", "/pengaturan"] as const;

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
  const { scrolled } = useScrollState();
  const queryClient = useQueryClient();
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const { data, isPending } = useQuery(shellQuery());
  // Belum punya keluarga (atau masih menunggu persetujuan): halaman penuh tanpa bilah atas & menu bawah.
  const onboarding = data === null || Boolean(data?.me.relation?.startsWith("PENDING:"));
  const chrome = !isPending && !onboarding;
  
  // State panel & tampilan profil
  const [profileOpen, setProfileOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);

  // Posisi sentuhan geser layar (swipe tab)
  const touchRef = useRef<{ startX: number; startY: number; ignore: boolean }>({
    startX: 0,
    startY: 0,
    ignore: false,
  });

  const meName = data?.me?.name || "Saya";
  const familyId = data?.family?.id;

  // Swipe navigation antar tab
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    const target = e.target as HTMLElement | null;
    // Di sub menu Keuangan, kartu berupa tombol tetap boleh digeser
    const isSubPage = FINANCE_PAGES.includes(currentPath);
    const isInteractive = target?.closest(
      `.overflow-x-auto, input, textarea, select, [role="dialog"], [data-swipe-ignore="true"]${isSubPage ? "" : ", button"}`
    );
    touchRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      ignore: Boolean(isInteractive),
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!chrome || touchRef.current.ignore) return;
    const touch = e.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchRef.current.startX;
    const deltaY = touch.clientY - touchRef.current.startY;

    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      if (FINANCE_PAGES.includes(currentPath)) {
        // Sentuhan dari tepi layar dibiarkan untuk gestur kembali bawaan ponsel
        if (deltaX < 0 || touchRef.current.startX < 24) return;
        if (router.history.canGoBack()) router.history.back();
        else router.navigate({ to: "/keuangan" });
        return;
      }

      const currentIdx = MAIN_TABS.findIndex(
        (tab) => currentPath === tab || currentPath.startsWith(tab + "/")
      );
      if (currentIdx === -1) return;

      if (deltaX < -60 && currentIdx < MAIN_TABS.length - 1) {
        const nextTab = MAIN_TABS[currentIdx + 1];
        if (nextTab) router.navigate({ to: nextTab });
      } else if (deltaX > 60 && currentIdx > 0) {
        const prevTab = MAIN_TABS[currentIdx - 1];
        if (prevTab) router.navigate({ to: prevTab });
      }
    }
  };

  // Refresh Cache & Sinkronisasi
  async function handleRefresh() {
    setBusy(true);
    try {
      await queryClient.invalidateQueries();
      toast.success("Data terbaru berhasil dimuat ulang.");
    } catch {
      toast.error("Gagal memuat ulang data.");
    } finally {
      setBusy(false);
    }
  }

  // Keluar akun
  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setBusy(false);
      toast.error("Belum bisa keluar. Coba lagi.");
      return;
    }
    setProfileOpen(false);
    setConfirmOut(false);
    setBusy(false);
    await router.navigate({ to: "/", replace: true });
  }

  if (onboarding && currentPath !== "/beranda") return <Navigate to="/beranda" replace />;

  return (
    <>
      {chrome && (
      <>
      {/* Header Freeze Menetap di Seluruh Halaman */}
      <div data-app-topbar className={`fixed top-0 inset-x-0 z-[60] transition-colors duration-300 ${scrolled ? "bg-terra/90" : "bg-terra"} text-surface h-16 px-5 flex items-center justify-between gap-3 mx-auto`}>
        <Link to="/beranda" aria-label="Ruma, ke Beranda" className="flex items-center h-10 min-w-0">
          <Wordmark className="h-[20px]" />
        </Link>

        {/* Tombol Profil & Wadah Popover Melayang */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setConfirmOut(false);
            }}
            aria-label={profileOpen ? "Tutup profil" : "Buka profil"}
            className="relative z-[80] w-11 h-11 p-0 shrink-0 grid place-items-center active:scale-95 transition-transform"
          >
            <span className="w-10 h-10 shrink-0 rounded-full bg-surface text-terra grid place-items-center shadow-xs">
              <Mark className="w-5 h-5" />
            </span>
          </button>

          {/* Kartu Popover Melayang */}
          {profileOpen && (
            <>
              <div 
                className="fixed inset-0 z-[65]" 
                onClick={() => { setProfileOpen(false); setConfirmOut(false); }} 
              />

              <div className="absolute top-0 right-0 z-[70] w-[220px] sm:w-[260px] bg-surface text-ink rounded-2xl shadow-xl border border-line p-2 pt-0 animate-in fade-in zoom-in-95 duration-150">
                <div>
                  <div className="h-11 flex items-center pr-11 pl-1 text-left">
                    <p className="font-semibold text-[13px] leading-tight truncate">{meName}</p>
                  </div>

                  <div className="h-px bg-line/60 -mx-2 mb-1" />

                  {/* Menu Navigasi ke /pengaturan & Refresh */}
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12.5px] hover:bg-sand/60 active:bg-sand transition-colors text-ink"
                      onClick={() => {
                        setProfileOpen(false);
                        router.navigate({ to: "/pengaturan" });
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <Settings size={15} className="text-muted" />
                        Pengaturan
                      </span>
                    </button>

                    <button
                      type="button"
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12.5px] hover:bg-sand/60 active:bg-sand transition-colors text-ink"
                      disabled={busy}
                      onClick={handleRefresh}
                    >
                      <span className="flex items-center gap-2">
                        <RefreshCw size={14} className={`text-muted ${busy ? "animate-spin" : ""}`} />
                        Refresh
                      </span>
                    </button>
                  </div>

                  <div className="border-t border-line/70 my-1" />

                  {/* Tombol Keluar */}
                  {confirmOut ? (
                    <div className="bg-destructive/10 rounded-xl p-2 text-center">
                      <p className="text-[11px] text-destructive font-medium">Yakin keluar?</p>
                      <div className="flex gap-1 mt-1.5">
                        <button
                          type="button"
                          className="flex-1 h-7 rounded-lg bg-surface border border-line text-[10.5px] font-medium"
                          onClick={() => setConfirmOut(false)}
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          className="flex-1 h-7 rounded-lg bg-destructive text-destructive-foreground text-[10.5px] font-medium"
                          disabled={busy}
                          onClick={signOut}
                        >
                          {busy ? "…" : "Keluar"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[12.5px] text-destructive hover:bg-destructive/10 active:bg-destructive/15 transition-colors font-medium"
                      onClick={() => setConfirmOut(true)}
                    >
                      <LogOut size={15} />
                      Keluar
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      </>
      )}

      {/* Area Konten Utama */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={chrome ? "pt-[calc(4rem+env(safe-area-inset-top,0px))] min-h-[calc(100vh-4rem)]" : "pt-[env(safe-area-inset-top,0px)] min-h-screen"}
      >
        <Outlet />
      </div>

      {/* TabBar Menetap di Bawah */}
      {chrome && <TabBar />}

      {/* Menu Catat Cepat Melayang (hanya untuk akun yang sudah punya keluarga) */}
      {chrome && familyId && <QuickCatat />}

      {/* Lembar Notifikasi */}
      <Sheet open={alertOpen} onClose={() => setAlertOpen(false)} title="Pengingat & Notifikasi">
        <div className="py-6 text-center text-muted text-[13px]">
          Tidak ada notifikasi baru saat ini.
        </div>
      </Sheet>
    </>
  );
}
