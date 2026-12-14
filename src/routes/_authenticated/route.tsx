import { createFileRoute, Outlet, redirect, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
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
  UserCheck,
  ChevronLeft,
  X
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
  
  // State panel & tampilan
  const [profileOpen, setProfileOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"menu" | "settings">("menu");
  const [alertOpen, setAlertOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Posisi sentuhan geser layar (swipe tab)
  const touchRef = useRef<{ startX: number; startY: number; ignore: boolean }>({
    startX: 0,
    startY: 0,
    ignore: false,
  });

  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";
  const myRole = data?.me?.role === "parent" ? "Orang Tua" : "Anggota";
  const familyId = data?.family?.id;

  // Swipe navigation antar tab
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

  // --- 1. Cadangkan Data (Pengguna Memilih Lokasi Penyimpanan) ---
  async function handleBackup() {
    if (!familyId) {
      toast.error("Data keluarga tidak ditemukan.");
      return;
    }
    setBusy(true);
    toast.info("Menyiapkan cadangan data...");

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

      const fileData = JSON.stringify(backupPayload, null, 2);
      const safeFamily = familyName.toLowerCase().replace(/[^a-z0-9]/g, "-");
      const dateStr = new Date().toISOString().split("T")[0];
      const suggestedFileName = `rumahku-${safeFamily}-${dateStr}.json`;

      // Jika browser mendukung pemilihan folder simpan secara langsung
      if ("showSaveFilePicker" in window) {
        try {
          const fileHandle = await (window as any).showSaveFilePicker({
            suggestedName: suggestedFileName,
            types: [
              {
                description: "JSON Backup Rumahku",
                accept: { "application/json": [".json"] },
              },
            ],
          });
          const writableStream = await fileHandle.createWritable();
          await writableStream.write(fileData);
          await writableStream.close();
          toast.success("File cadangan berhasil disimpan di lokasi pilihan Anda!");
          return;
        } catch (pickerErr: any) {
          // Jika pengguna membatalkan dialog penyimpanan
          if (pickerErr.name === "AbortError") {
            toast.info("Penyimpanan dibatalkan.");
            return;
          }
        }
      }

      // Jalur fallback (perangkat mobile / browser tanpa file picker)
      const blob = new Blob([fileData], { type: "application/json" });
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = suggestedFileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);

      toast.success("File cadangan berhasil diunduh!");
    } catch (err: any) {
      toast.error(err.message || "Gagal mencadangkan data.");
    } finally {
      setBusy(false);
    }
  }

  // --- 2. Pulihkan Data (Pengguna Memilih File dari Folder) ---
  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !familyId) return;

    if (!confirm(`Pulihkan data dari file "${file.name}"?\nData dari file ini akan digabungkan ke akun keluarga Anda.`)) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsRestoring(true);
    toast.info("Memulihkan data keluarga...");

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed.app !== "Rumahku" || !parsed.data) {
          throw new Error("Format file cadangan tidak valid.");
        }

        const d = parsed.data;

        if (d.wallets?.length) {
          await supabase.from("wallets").upsert(d.wallets.map((w: any) => ({ ...w, family_id: familyId })));
        }
        if (d.categories?.length) {
          await supabase.from("categories").upsert(d.categories.map((c: any) => ({ ...c, family_id: familyId })));
        }
        if (d.transactions?.length) {
          await supabase.from("transactions").upsert(d.transactions.map((t: any) => ({ ...t, family_id: familyId })));
        }
        if (d.debts?.length) {
          await supabase.from("debts").upsert(d.debts.map((deb: any) => ({ ...deb, family_id: familyId })));
        }
        if (d.bills?.length) {
          await supabase.from("bills").upsert(d.bills.map((b: any) => ({ ...b, family_id: familyId })));
        }
        if (d.events?.length) {
          await supabase.from("events").upsert(d.events.map((ev: any) => ({ ...ev, family_id: familyId })));
        }
        if (d.tasks?.length) {
          await supabase.from("tasks").upsert(d.tasks.map((tk: any) => ({ ...tk, family_id: familyId })));
        }
        if (d.goals?.length) {
          await supabase.from("goals").upsert(d.goals.map((g: any) => ({ ...g, family_id: familyId })));
        }
        if (d.arisan?.length) {
          await supabase.from("arisan").upsert(d.arisan.map((a: any) => ({ ...a, family_id: familyId })));
        }
        if (d.journals?.length) {
          await supabase.from("journals").upsert(d.journals.map((j: any) => ({ ...j, family_id: familyId })));
        }

        await queryClient.invalidateQueries();
        toast.success("Pemulihan data berhasil diselesaikan!");
        setProfileOpen(false);
      } catch (err: any) {
        toast.error(err.message || "Gagal membaca atau memulihkan data.");
      } finally {
        setIsRestoring(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };

    reader.onerror = () => {
      toast.error("Gagal membaca file pilihan Anda.");
      setIsRestoring(false);
    };

    reader.readAsText(file);
  }

  // --- 3. Refresh Cache & Sinkronisasi ---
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

  // Sign out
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

  return (
    <>
      {/* File input tersembunyi untuk memilih file cadangan */}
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

        {/* Tombol Profil & Wadah Popover Melayang */}
        <div className="relative">
          {/* Tombol Profil Normal di Header */}
          <button
            type="button"
            onClick={() => {
              setProfileOpen(true);
              setViewMode("menu");
              setConfirmOut(false);
            }}
            aria-label="Buka profil"
            className="w-11 h-11 p-0 shrink-0 grid place-items-center active:scale-95 transition-transform"
          >
            <Avatar name={meName} size={36} ring />
          </button>

          {/* Kartu Profil yang Menimpa Posisi Tombol Persis */}
          {profileOpen && (
            <>
              {/* Latar Belakang Transparan untuk Menutup Saat Diklik di Luar */}
              <div 
                className="fixed inset-0 z-[65]" 
                onClick={() => { setProfileOpen(false); setConfirmOut(false); }} 
              />

              {/* Kontainer Popover Melayang Menimpa Pojok Kanan Atas */}
              <div className="absolute -right-px -top-px z-[70] w-[280px] bg-surface text-ink rounded-2xl shadow-xl border border-line p-2 pt-0 animate-in fade-in zoom-in-95 duration-150">
                
                {/* Tampilan 1: Menu Utama Profil */}
                {viewMode === "menu" ? (
                  <div className="space-y-2">
                    {/* Baris Atas: Nama di Kiri, Avatar Persis Menimpa Logo Header di Kanan */}
                    <div className="flex items-center justify-between pl-2 pr-0 h-11">
                      <div className="min-w-0 flex-1 text-left pr-2">
                        <p className="font-semibold text-[14px] leading-tight truncate">{meName}</p>
                        <p className="text-muted text-[11px] truncate mt-0.5">{familyName} · {myRole}</p>
                      </div>
                      
                      {/* Avatar kanan: ukuran, bentuk, dan posisi sama persis 1:1 dengan header */}
                      <button
                        type="button"
                        onClick={() => setProfileOpen(false)}
                        aria-label="Tutup profil"
                        className="w-11 h-11 p-0 shrink-0 grid place-items-center active:scale-95 transition-transform"
                      >
                        <Avatar name={meName} size={36} ring />
                      </button>
                    </div>

                    <div className="h-px bg-line/60 -mx-2" />

                    {/* Daftar Menu Cepat */}
                    <div className="space-y-1 pt-0.5">
                      <button
                        type="button"
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] hover:bg-sand/60 active:bg-sand transition-colors text-ink"
                        onClick={() => { setProfileOpen(false); setAlertOpen(true); }}
                      >
                        <span className="flex items-center gap-2.5">
                          <Bell size={16} className="text-muted" />
                          Notifikasi
                        </span>
                        <ChevronRight size={14} className="text-muted" />
                      </button>

                      <button
                        type="button"
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] hover:bg-sand/60 active:bg-sand transition-colors text-ink"
                        onClick={() => setViewMode("settings")}
                      >
                        <span className="flex items-center gap-2.5">
                          <Settings size={16} className="text-muted" />
                          Pengaturan & Cadangan
                        </span>
                        <ChevronRight size={14} className="text-muted" />
                      </button>

                      <button
                        type="button"
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] hover:bg-sand/60 active:bg-sand transition-colors text-ink"
                        disabled={busy}
                        onClick={handleRefresh}
                      >
                        <span className="flex items-center gap-2.5">
                          <RefreshCw size={15} className={`text-muted ${busy ? "animate-spin" : ""}`} />
                          Segarkan Data
                        </span>
                      </button>
                    </div>

                    <div className="border-t border-line/70 pt-1" />

                    {/* Konfirmasi Keluar */}
                    {confirmOut ? (
                      <div className="bg-destructive/10 rounded-xl p-2.5 text-center">
                        <p className="text-[12px] text-destructive font-medium">Yakin ingin keluar?</p>
                        <div className="flex gap-1.5 mt-2">
                          <button
                            type="button"
                            className="flex-1 h-8 rounded-lg bg-surface border border-line text-[11px] font-medium"
                            onClick={() => setConfirmOut(false)}
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            className="flex-1 h-8 rounded-lg bg-destructive text-destructive-foreground text-[11px] font-medium"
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
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-destructive hover:bg-destructive/10 active:bg-destructive/15 transition-colors font-medium"
                        onClick={() => setConfirmOut(true)}
                      >
                        <LogOut size={16} />
                        Keluar Akun
                      </button>
                    )}
                  </div>
                ) : (
                  /* Tampilan 2: Menu Pengaturan, Cadangkan & Pulihkan */
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-1.5 border-b border-line/70">
                      <button
                        type="button"
                        className="flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink"
                        onClick={() => setViewMode("menu")}
                      >
                        <ChevronLeft size={15} />
                        Kembali
                      </button>
                      <span className="text-[12px] font-semibold">Pengaturan</span>
                      <button
                        type="button"
                        className="text-muted hover:text-ink p-0.5"
                        onClick={() => setProfileOpen(false)}
                      >
                        <X size={15} />
                      </button>
                    </div>

                    {/* Tombol Cadangkan & Pulihkan */}
                    <div className="space-y-2">
                      <p className="text-[11px] text-muted leading-tight">
                        Pilih lokasi untuk menyimpan berkas atau ambil file cadangan dari folder perangkat:
                      </p>

                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={busy || isRestoring}
                          onClick={handleBackup}
                          className="flex items-center justify-center gap-1.5 h-10 px-2 rounded-xl bg-sand/70 hover:bg-sand border border-line text-[12px] font-medium text-ink active:scale-98 transition-all"
                        >
                          <Download size={15} className="text-terra" />
                          Cadangkan
                        </button>

                        <button
                          type="button"
                          disabled={busy || isRestoring}
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center justify-center gap-1.5 h-10 px-2 rounded-xl bg-sand/70 hover:bg-sand border border-line text-[12px] font-medium text-ink active:scale-98 transition-all"
                        >
                          <Upload size={15} className="text-terra" />
                          {isRestoring ? "Proses…" : "Pulihkan"}
                        </button>
                      </div>
                    </div>

                    {/* Info Ringkas Akun */}
                    <div className="p-2.5 bg-sand/50 rounded-xl border border-line/60 text-[11px] space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted">Peran</span>
                        <span className="font-medium text-ink">{myRole}</span>
                      </div>
                      <div className="flex justify-between border-t border-line/50 pt-1">
                        <span className="text-muted">Keluarga</span>
                        <span className="font-medium text-ink truncate max-w-[120px]">{familyName}</span>
                      </div>
                      <div className="flex justify-between border-t border-line/50 pt-1">
                        <span className="text-muted">Versi</span>
                        <span className="font-medium text-ink">1.0.0 Cloud</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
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
      <Sheet open={alertOpen} onClose={() => setAlertOpen(false)} title="Pengingat & Notifikasi">
        <div className="py-6 text-center text-muted text-[13px]">
          Tidak ada notifikasi baru saat ini.
        </div>
      </Sheet>
    </>
  );
}
