import { createFileRoute, Outlet, redirect, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useTransition } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Mark, Sheet, TabBar } from "@/components/app/ui";
import { persistSnapshots, restoreSnapshot } from "@/lib/snapshot";
import { homeQuery } from "@/lib/home.functions";
import { toast } from "sonner";
import { 
  Bell, 
  ChevronRight, 
  LogOut, 
  Settings, 
  Download, 
  Upload, 
  RefreshCw, 
  ShieldCheck, 
  Info, 
  Database, 
  UserCheck 
} from "lucide-react";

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
  const queryClient = useQueryClient();
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const { data } = useQuery(homeQuery());
  
  // Panel Sheet: none | profile | alerts | settings
  const [panel, setPanel] = useState<"none" | "profile" | "alerts" | "settings">("none");
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Posisi sentuhan geser layar
  const touchRef = useRef<{ startX: number; startY: number; ignore: boolean }>({
    startX: 0,
    startY: 0,
    ignore: false,
  });

  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";
  const myRole = data?.me?.role === "parent" ? "Orang Tua / Pengelola" : "Anggota Keluarga";
  const familyId = data?.family?.id;

  // Touch handlers untuk navigasi usap layar
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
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

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchRef.current.ignore) return;
    const touch = e.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchRef.current.startX;
    const deltaY = touch.clientY - touchRef.current.startY;

    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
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

  // --- 1. Fungsi Unduh / Backup Seluruh Data Keluarga ---
  async function handleBackup() {
    if (!familyId) {
      toast.error("Data keluarga tidak ditemukan.");
      return;
    }
    setBusy(true);
    toast.info("Sedang menyiapkan file cadangan...");

    try {
      const [
        wallets,
        categories,
        transactions,
        debts,
        bills,
        events,
        tasks,
        goals,
        arisan,
        journals,
      ] = await Promise.all([
        supabase.from("wallets").select("*").eq("family_id", familyId),
        supabase.from("categories").select("*").eq("family_id", familyId),
        supabase.from("transactions").select("*").eq("family_id", familyId),
        supabase.from("debts").select("*").eq("family_id", familyId),
        supabase.from("bills").select("*").eq("family_id", familyId),
        supabase.from("events").select("*").eq("family_id", familyId),
        supabase.from("tasks").select("*").eq("family_id", familyId),
        supabase.from("goals").select("*").eq("family_id", familyId),
        supabase.from("arisan").select("*").eq("family_id", familyId),
        supabase.from("journals").select("*").eq("family_id", familyId),
      ]);

      const backupPayload = {
        app: "Rumahku",
        version: "1.0",
        exported_at: new Date().toISOString(),
        family: {
          id: familyId,
          name: familyName,
        },
        data: {
          wallets: wallets.data || [],
          categories: categories.data || [],
          transactions: transactions.data || [],
          debts: debts.data || [],
          bills: bills.data || [],
          events: events.data || [],
          tasks: tasks.data || [],
          goals: goals.data || [],
          arisan: arisan.data || [],
          journals: journals.data || [],
        },
      };

      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(backupPayload, null, 2))}`;
      const downloadAnchor = document.createElement("a");
      const safeFamilyName = familyName.toLowerCase().replace(/[^a-z0-9]/g, "-");
      const dateStr = new Date().toISOString().split("T")[0];
      downloadAnchor.setAttribute("href", jsonString);
      downloadAnchor.setAttribute("download", `rumahku-${safeFamilyName}-${dateStr}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      toast.success("File cadangan berhasil diunduh!");
    } catch (err: any) {
      toast.error(err.message || "Gagal mencadangkan data.");
    } finally {
      setBusy(false);
    }
  }

  // --- 2. Fungsi Impor / Pulihkan File Backup JSON ---
  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !familyId) return;

    if (!confirm(`Pulihkan data dari "${file.name}"?\nData dari file ini akan dimasukkan ke akun keluarga Anda.`)) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsRestoring(true);
    toast.info("Sedang memproses file cadangan...");

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed.app !== "Rumahku" || !parsed.data) {
          throw new Error("Format file cadangan tidak valid atau bukan dari aplikasi Rumahku.");
        }

        const d = parsed.data;

        // Upsert data dompet & kategori terlebih dahulu
        if (d.wallets?.length) {
          const walletsToSave = d.wallets.map((w: any) => ({ ...w, family_id: familyId }));
          await supabase.from("wallets").upsert(walletsToSave);
        }
        if (d.categories?.length) {
          const catsToSave = d.categories.map((c: any) => ({ ...c, family_id: familyId }));
          await supabase.from("categories").upsert(catsToSave);
        }
        if (d.transactions?.length) {
          const txsToSave = d.transactions.map((t: any) => ({ ...t, family_id: familyId }));
          await supabase.from("transactions").upsert(txsToSave);
        }
        if (d.debts?.length) {
          const debtsToSave = d.debts.map((deb: any) => ({ ...deb, family_id: familyId }));
          await supabase.from("debts").upsert(debtsToSave);
        }
        if (d.bills?.length) {
          const billsToSave = d.bills.map((b: any) => ({ ...b, family_id: familyId }));
          await supabase.from("bills").upsert(billsToSave);
        }
        if (d.events?.length) {
          const eventsToSave = d.events.map((ev: any) => ({ ...ev, family_id: familyId }));
          await supabase.from("events").upsert(eventsToSave);
        }
        if (d.tasks?.length) {
          const tasksToSave = d.tasks.map((tk: any) => ({ ...tk, family_id: familyId }));
          await supabase.from("tasks").upsert(tasksToSave);
        }
        if (d.goals?.length) {
          const goalsToSave = d.goals.map((g: any) => ({ ...g, family_id: familyId }));
          await supabase.from("goals").upsert(goalsToSave);
        }
        if (d.arisan?.length) {
          const arisanToSave = d.arisan.map((a: any) => ({ ...a, family_id: familyId }));
          await supabase.from("arisan").upsert(arisanToSave);
        }
        if (d.journals?.length) {
          const journalsToSave = d.journals.map((j: any) => ({ ...j, family_id: familyId }));
          await supabase.from("journals").upsert(journalsToSave);
        }

        // Segarkan data aplikasi secara menyeluruh
        await queryClient.invalidateQueries();
        toast.success("Pemulihan data berhasil diselesaikan!");
        setPanel("none");
      } catch (err: any) {
        toast.error(err.message || "Gagal memulihkan file cadangan.");
      } finally {
        setIsRestoring(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };

    reader.onerror = () => {
      toast.error("Gagal membaca file.");
      setIsRestoring(false);
    };

    reader.readAsText(file);
  }

  // --- 3. Bersihkan Cache & Muat Ulang ---
  async function handleRefreshCache() {
    setBusy(true);
    try {
      await queryClient.invalidateQueries();
      toast.success("Cache lokal dibersihkan & data terbaru disinkronkan.");
    } catch {
      toast.error("Gagal menyinkronkan data.");
    } finally {
      setBusy(false);
    }
  }

  // Keluar Akun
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
      {/* Input File Tersembunyi untuk Impor */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFileSelected}
      />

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

      {/* Area Konten Utama */}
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

      {/* Lembar Profil Utama */}
      <Sheet open={panel === "profile"} onClose={() => { setPanel("none"); setConfirmOut(false); }} title="Profil">
        <div className="space-y-3 pb-2">
          {/* Kartu Profil Pengguna */}
          <div className="flex items-center gap-3 bg-sand rounded-[22px] p-4">
            <Avatar name={meName} size={52} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[15px] break-words">{meName}</p>
              <p className="text-muted text-[12px] mt-0.5 break-words">{familyName} · {myRole}</p>
            </div>
          </div>

          {/* Tombol Menuju Notifikasi */}
          <Btn variant="secondary" className="w-full !justify-start !px-4" onClick={() => { setConfirmOut(false); setPanel("alerts"); }}>
            <Bell size={18} />
            <span className="flex-1 text-left">Notifikasi</span>
            <ChevronRight size={16} />
          </Btn>

          {/* Tombol Menuju Pengaturan & Cadangan */}
          <Btn variant="secondary" className="w-full !justify-start !px-4" onClick={() => { setConfirmOut(false); setPanel("settings"); }}>
            <Settings size={18} />
            <span className="flex-1 text-left">Pengaturan & Cadangan</span>
            <ChevronRight size={16} />
          </Btn>

          {/* Tombol Keluar dengan Konfirmasi */}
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

      {/* Lembar Menu Pengaturan & Cadangan Data */}
      <Sheet open={panel === "settings"} onClose={() => setPanel("profile")} title="Pengaturan">
        <div className="space-y-4 pb-4">
          
          {/* Bagian 1: Cadangan & Pemulihan Data */}
          <div>
            <div className="flex items-center gap-1.5 px-1 mb-2">
              <Database size={15} className="text-terra" />
              <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">Cadangan & Pemulihan</span>
            </div>
            <div className="bg-sand/60 rounded-[20px] p-3 space-y-2 border border-line">
              <div className="p-1 text-[12px] text-muted leading-relaxed">
                Unduh salinan data keluarga Anda atau pulihkan data dari file JSON cadangan sebelumnya.
              </div>
              
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Btn
                  variant="secondary"
                  className="!h-11 !text-[13px] !px-3 gap-1.5 bg-surface"
                  disabled={busy || isRestoring}
                  onClick={handleBackup}
                >
                  <Download size={16} className="text-terra" />
                  Cadangkan
                </Btn>

                <Btn
                  variant="secondary"
                  className="!h-11 !text-[13px] !px-3 gap-1.5 bg-surface"
                  disabled={busy || isRestoring}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} className="text-terra" />
                  {isRestoring ? "Memulihkan…" : "Pulihkan"}
                </Btn>
              </div>
            </div>
          </div>

          {/* Bagian 2: Akun & Peran */}
          <div>
            <div className="flex items-center gap-1.5 px-1 mb-2">
              <UserCheck size={15} className="text-terra" />
              <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">Informasi Akun</span>
            </div>
            <div className="bg-sand/60 rounded-[20px] p-3.5 space-y-2.5 border border-line text-[13px]">
              <div className="flex justify-between items-center py-0.5">
                <span className="text-muted">Nama Pengguna</span>
                <span className="font-medium text-ink">{meName}</span>
              </div>
              <div className="flex justify-between items-center py-0.5 border-t border-line/60">
                <span className="text-muted">Peran Keluarga</span>
                <span className="font-medium text-ink">{myRole}</span>
              </div>
              <div className="flex justify-between items-center py-0.5 border-t border-line/60">
                <span className="text-muted">Keluarga</span>
                <span className="font-medium text-ink">{familyName}</span>
              </div>
            </div>
          </div>

          {/* Bagian 3: Penyimpanan & Sinkronisasi */}
          <div>
            <div className="flex items-center gap-1.5 px-1 mb-2">
              <RefreshCw size={15} className="text-terra" />
              <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">Penyimpanan & Cache</span>
            </div>
            <div className="bg-sand/60 rounded-[20px] p-3 space-y-2.5 border border-line">
              <p className="text-[12px] text-muted leading-relaxed px-1">
                Gunakan fitur ini jika data di layar terasa belum terperbarui atau ingin membersihkan cache lokal perangkat.
              </p>
              <Btn
                variant="secondary"
                className="w-full !h-10 !text-[13px] bg-surface gap-2"
                disabled={busy}
                onClick={handleRefreshCache}
              >
                <RefreshCw size={15} className={busy ? "animate-spin text-terra" : "text-terra"} />
                Segarkan & Bersihkan Cache
              </Btn>
            </div>
          </div>

          {/* Bagian 4: Tentang Aplikasi */}
          <div>
            <div className="flex items-center gap-1.5 px-1 mb-2">
              <Info size={15} className="text-terra" />
              <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">Tentang Rumahku</span>
            </div>
            <div className="bg-sand/60 rounded-[20px] p-3.5 space-y-2 border border-line text-[12px]">
              <div className="flex justify-between items-center">
                <span className="text-muted">Versi Aplikasi</span>
                <span className="font-medium">1.0.0 (Modern Cloud)</span>
              </div>
              <div className="flex justify-between items-center border-t border-line/60 pt-2">
                <span className="text-muted">Tema Visual</span>
                <span className="font-medium">Warm Sand & Terracotta</span>
              </div>
              <div className="flex items-center gap-1.5 text-muted pt-1">
                <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                <span>Data dienkripsi dan terlindungi otentikasi keluarga.</span>
              </div>
            </div>
          </div>

          {/* Tombol Kembali ke Profil */}
          <div className="pt-1">
            <Btn variant="secondary" className="w-full !h-11" onClick={() => setPanel("profile")}>
              Kembali ke Profil
            </Btn>
          </div>

        </div>
      </Sheet>
    </>
  );
}
