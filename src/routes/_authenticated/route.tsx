import { createFileRoute, Outlet, redirect, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, Mark, Sheet, TabBar } from "@/components/app/ui";
import { QuickCatat } from "@/components/app/quick-catat";
import { persistSnapshots, restoreSnapshot } from "@/lib/snapshot";
import { homeQuery } from "@/lib/home.functions";
import { toast } from "sonner";
import { 
  Settings, 
  Download, 
  Upload, 
  RefreshCw, 
  LogOut,
  KeyRound,
  Fingerprint,
  ChevronLeft,
  Lock,
  Check
} from "lucide-react";
import {
  checkBiometricAvailability,
  hasPinRegistered,
  hasBiometricRegistered,
  savePin,
  registerBiometric,
  removeBiometric,
  syncPinFromCloud,
} from "@/lib/security-auth";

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
  
  // State panel & tampilan profil
  const [profileOpen, setProfileOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"menu" | "settings">("menu");
  const [alertOpen, setAlertOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State Keamanan PIN & Biometrik
  const [bioSupported, setBioSupported] = useState(false);
  const [pinRegistered, setPinRegistered] = useState(false);
  const [bioRegistered, setBioRegistered] = useState(false);

  // Modal Input PIN 6 Digit
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinStep, setPinStep] = useState<"input" | "confirm">("input");

  // Posisi sentuhan geser layar (swipe tab)
  const touchRef = useRef<{ startX: number; startY: number; ignore: boolean }>({
    startX: 0,
    startY: 0,
    ignore: false,
  });

  const meId = data?.me?.user_id || data?.me?.id;
  const meEmail = "";
  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";
  const myRole = data?.me?.role === "parent" ? "Orang Tua" : "Anggota";
  const familyId = data?.family?.id;

  // Cek ketersediaan sensor perangkat & data tersimpan saat menu dibuka
  useEffect(() => {
    if (!meId) return;
    checkBiometricAvailability().then(setBioSupported);
    const hasLocalPin = hasPinRegistered(meId);
    setPinRegistered(hasLocalPin);
    setBioRegistered(hasBiometricRegistered(meId));
    if (hasLocalPin) return;
    // Belum ada di perangkat ini: baca langsung dari akun
    let active = true;
    void syncPinFromCloud(meId).then((hasCloudPin) => {
      if (active && hasCloudPin) setPinRegistered(true);
    });
    return () => { active = false; };
  }, [meId, profileOpen]);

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

  // --- Aksi Keamanan PIN ---
  const handleOpenPinModal = () => {
    setPinInput("");
    setPinConfirm("");
    setPinStep("input");
    setPinModalOpen(true);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meId) return;

    if (pinStep === "input") {
      if (!/^\d{6}$/.test(pinInput)) {
        toast.error("PIN harus terdiri dari 6 digit angka.");
        return;
      }
      setPinStep("confirm");
      return;
    }

    if (pinInput !== pinConfirm) {
      toast.error("Konfirmasi PIN tidak cocok. Silakan ulangi.");
      setPinConfirm("");
      return;
    }

    await savePin(pinInput, meId);
    setPinRegistered(true);
    setPinModalOpen(false);
    toast.success("PIN 6 digit berhasil disimpan!");
  };

  // --- Aksi Keamanan Biometrik ---
  const handleToggleBiometric = async () => {
    if (!meId || !bioSupported) return;

    if (bioRegistered) {
      removeBiometric(meId);
      setBioRegistered(false);
      toast.success("Biometrik dinonaktifkan.");
    } else {
      toast.info("Menghubungkan sensor biometrik perangkat...");
      const ok = await registerBiometric(meId, meEmail);
      if (ok) {
        setBioRegistered(true);
        toast.success("Face ID / Sidik Jari berhasil didaftarkan!");
      } else {
        toast.error("Pendaftaran biometrik dibatalkan atau tidak didukung.");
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
          if (pickerErr.name === "AbortError") {
            toast.info("Penyimpanan dibatalkan.");
            return;
          }
        }
      }

      // Jalur fallback (mobile/browser biasa)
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

  // --- 2. Pulihkan Data ---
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
      {/* Pita atas sewarna layar aplikasi terkunci untuk area status bar */}
      <div aria-hidden className="fixed top-0 inset-x-0 z-[90] bg-[#2B211B] pointer-events-none"style={{ height: "env(safe-area-inset-top)" }}/>

      <div
        className="fixed inset-x-0 z-[60] bg-bg text-ink h-16 px-5 flex items-center justify-between gap-3 max-w-[440px] mx-auto shadow-xs"
        style={{ top: "env(safe-area-inset-top)" }}
      >

        <Link to="/beranda" aria-label="Rumahku, ke Beranda" className="flex items-center gap-2 min-w-0">
          <span className="w-10 h-10 shrink-0 rounded-full bg-surface text-terra grid place-items-center shadow-xs">
            <Mark className="w-5 h-5" />
          </span>
          <span className="font-brand text-[20px] font-medium tracking-[-0.01em]">Rumahku</span>
        </Link>

        {/* Tombol Profil & Wadah Popover Melayang */}
        <div className="relative">
          {/* 1. Tombol Profil Asli di Header - z-[80] agar SELALU di atas kartu */}
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setViewMode("menu");
              setConfirmOut(false);
            }}
            aria-label={profileOpen ? "Tutup profil" : "Buka profil"}
            className="relative z-[80] w-11 h-11 p-0 shrink-0 grid place-items-center active:scale-95 transition-transform"
          >
            <Avatar name={meName} size={36} ring />
          </button>

          {/* 2. Kartu Popover Melayang */}
          {profileOpen && (
            <>
              {/* Latar Belakang Transparan untuk Menutup Saat Diklik di Luar */}
              <div 
                className="fixed inset-0 z-[65]" 
                onClick={() => { setProfileOpen(false); setConfirmOut(false); }} 
              />

              {/* Kontainer Kartu dengan z-[70] */}
              <div className="absolute top-0 right-0 z-[70] w-[220px] bg-surface text-ink rounded-2xl shadow-xl border border-line p-2 pt-0 animate-in fade-in zoom-in-95 duration-150">
                
                {/* Tampilan 1: Menu Utama Profil */}
                {viewMode === "menu" ? (
                  <div>
                    {/* Baris Atas: Nama Saja di Kiri, Ruang Kanan Kosong untuk Avatar Header */}
                    <div className="h-11 flex items-center pr-11 pl-1 text-left">
                      <p className="font-semibold text-[13px] leading-tight truncate">{meName}</p>
                    </div>

                    <div className="h-px bg-line/60 -mx-2 mb-1" />

                    {/* Daftar Menu Cepat */}
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12.5px] hover:bg-sand/60 active:bg-sand transition-colors text-ink"
                        onClick={() => setViewMode("settings")}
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

                    {/* Konfirmasi Keluar */}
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
                ) : (
                  /* Tampilan 2: Menu Pengaturan (Cadangkan, Pulihkan & Keamanan PIN/Biometrik) */
                  <div>
                    {/* Baris Atas dengan Tombol Kembali ke Menu Profil */}
                    <div className="h-11 flex items-center justify-between pr-11 pl-0 text-left">
                      <button
                        type="button"
                        onClick={() => setViewMode("menu")}
                        className="flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink transition-colors p-1"
                      >
                        <ChevronLeft size={16} />
                        <span>Pengaturan</span>
                      </button>
                    </div>

                    <div className="h-px bg-line/60 -mx-2 mb-1.5" />

                    {/* Cadangkan & Pulihkan */}
                    <div className="space-y-1">
                      <button
                        type="button"
                        disabled={busy || isRestoring}
                        onClick={handleBackup}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-sand/60 hover:bg-sand border border-line/60 text-[11.5px] font-medium text-ink active:scale-98 transition-all"
                      >
                        <span className="flex items-center gap-2">
                          <Download size={13} className="text-terra" />
                          Cadangkan Data
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busy || isRestoring}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-sand/60 hover:bg-sand border border-line/60 text-[11.5px] font-medium text-ink active:scale-98 transition-all"
                      >
                        <span className="flex items-center gap-2">
                          <Upload size={13} className="text-terra" />
                          {isRestoring ? "Memulihkan…" : "Pulihkan Data"}
                        </span>
                      </button>
                    </div>

                    {/* Seksi Keamanan Kunci: PIN & Biometrik */}
                    <div className="pt-2 pb-1 space-y-1 border-t border-line/50 mt-1.5">
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider px-1">Kunci & Keamanan</p>

                      {/* Tombol Pengaturan PIN 6 Digit */}
                      <button
                        type="button"
                        onClick={handleOpenPinModal}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-sand/40 hover:bg-sand border border-line/50 text-[11.5px] font-medium text-ink transition-all active:scale-98"
                      >
                        <span className="flex items-center gap-2">
                          <KeyRound size={13} className="text-terra" />
                          {pinRegistered ? "Ubah PIN (6 Digit)" : "Pasang PIN (Wajib)"}
                        </span>
                        <span className="text-[10px] text-muted">{pinRegistered ? "Aktif" : "Nihil"}</span>
                      </button>

                      {/* Tombol Biometrik: Otomatis Terkunci jika tidak didukung perangkat */}
                      <button
                        type="button"
                        disabled={!bioSupported}
                        onClick={handleToggleBiometric}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-[11.5px] font-medium transition-all active:scale-98 ${
                          bioSupported
                            ? "bg-sand/40 hover:bg-sand border-line/50 text-ink cursor-pointer"
                            : "bg-surface/40 border-line/30 text-muted/50 cursor-not-allowed opacity-50"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Fingerprint size={13} className={bioSupported ? "text-terra" : "text-muted/40"} />
                          {bioRegistered ? "Hapus Biometrik" : "Daftar Face ID / Jari"}
                        </span>
                        <span className="text-[10px]">
                          {!bioSupported ? "Terkunci" : bioRegistered ? "Aktif" : "Mati"}
                        </span>
                      </button>
                    </div>

                    {/* Ringkasan Akun */}
                    <div className="p-2 bg-sand/40 rounded-xl border border-line/50 text-[10px] space-y-0.5 mt-1">
                      <div className="flex justify-between items-center">
                        <span className="text-muted">Peran</span>
                        <span className="font-medium text-ink">{myRole}</span>
                      </div>
                      <div className="flex justify-between items-center border-t border-line/40 pt-0.5">
                        <span className="text-muted">Keluarga</span>
                        <span className="font-medium text-ink truncate max-w-[100px]">{familyName}</span>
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

      {/* Menu Catat Cepat Melayang (hanya untuk akun yang sudah punya keluarga) */}
      {familyId && <QuickCatat />}

      {/* Lembar Notifikasi */}
      <Sheet open={alertOpen} onClose={() => setAlertOpen(false)} title="Pengingat & Notifikasi">
        <div className="py-6 text-center text-muted text-[13px]">
          Tidak ada notifikasi baru saat ini.
        </div>
      </Sheet>

      {/* Lembar Pengaturan PIN 6 Digit */}
      <Sheet 
        open={pinModalOpen} 
        onClose={() => setPinModalOpen(false)} 
        title={pinRegistered ? "Ubah PIN Keamanan" : "Pasang PIN Keamanan"}
      >
        <form onSubmit={handleSavePin} className="space-y-4 pt-1 pb-4">
          <p className="text-[12px] text-muted text-center leading-normal">
            {pinStep === "input"
              ? "Masukkan 6 digit angka rahasia untuk membuka aplikasi saat terkunci."
              : "Masukkan kembali 6 digit angka tadi untuk mengonfirmasi."}
          </p>

          <div className="flex justify-center py-2">
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              required
              placeholder="••••••"
              value={pinStep === "input" ? pinInput : pinConfirm}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                if (pinStep === "input") setPinInput(val);
                else setPinConfirm(val);
              }}
              className="w-48 h-12 text-center text-2xl font-mono tracking-[0.4em] rounded-2xl bg-sand/60 border border-line text-ink focus:outline-none focus:border-terra"
            />
          </div>

          <div className="flex gap-2 pt-2">
            {pinStep === "confirm" && (
              <button
                type="button"
                onClick={() => setPinStep("input")}
                className="flex-1 h-11 rounded-full bg-sand hover:bg-sand/80 text-ink text-[13px] font-medium"
              >
                Ulangi
              </button>
            )}
            <button
              type="submit"
              disabled={(pinStep === "input" ? pinInput.length : pinConfirm.length) !== 6}
              className="flex-1 h-11 rounded-full bg-terra text-surface text-[13px] font-medium hover:opacity-90 active:scale-98 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {pinStep === "input" ? (
                <span>Lanjut Konfirmasi</span>
              ) : (
                <>
                  <Check size={16} />
                  <span>Simpan PIN</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
