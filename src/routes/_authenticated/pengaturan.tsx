import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Download,
  Upload,
  RefreshCw,
  LogOut,
  KeyRound,
  Fingerprint,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import {
  checkBiometricAvailability,
  hasPinRegistered,
  hasBiometricRegistered,
  savePin,
  registerBiometric,
  removeBiometric,
  syncPinFromCloud,
} from "@/lib/security-auth";
import { Badge, Btn, Card, Header, Screen, SectionTitle, Sheet } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan · Rumahku" },
      { name: "description", content: "Kelola akun, keamanan, dan data keluarga." },
      { property: "og:title", content: "Pengaturan · Rumahku" },
      { property: "og:description", content: "Kelola akun, keamanan, dan data keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PengaturanPage,
});

function PengaturanPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data } = useQuery(homeQuery());

  const [busy, setBusy] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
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

  const meId = data?.me?.user_id || data?.me?.id;
  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";
  const familyId = data?.family?.id;
  const myRole = data?.me?.role === "parent" ? "Orang Tua" : "Anggota";

  // Cek ketersediaan sensor perangkat & PIN saat laman dibuka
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
  }, [meId]);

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
      const ok = await registerBiometric(meId, "");
      if (ok) {
        setBioRegistered(true);
        toast.success("Face ID / Sidik Jari berhasil didaftarkan!");
      } else {
        toast.error("Pendaftaran biometrik dibatalkan atau tidak didukung.");
      }
    }
  };

  // --- Cadangkan Data ---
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

  // --- Pulihkan Data ---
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

  // --- Refresh Cache & Sinkronisasi ---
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
    setConfirmOut(false);
    setBusy(false);
    await router.navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Header title="Pengaturan" />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFileSelected}
      />

      <Screen className="space-y-5 pt-3">
        {/* Ringkasan Akun */}
        <Card className="bg-surface border border-line p-4 space-y-0.5">
          <p className="font-semibold text-[15px] break-words">{meName}</p>
          <div className="flex items-center gap-2 mt-1">
            <Badge tone="terra">{myRole}</Badge>
            <span className="text-[12px] text-muted break-words">{familyName}</span>
          </div>
        </Card>

        {/* Data & Sinkronisasi */}
        <div className="space-y-2">
          <SectionTitle>Data & Sinkronisasi</SectionTitle>

          <MenuRow
            icon={<RefreshCw size={17} className={busy ? "animate-spin" : ""} />}
            label="Muat Ulang Data"
            desc="Tarik data terbaru dari cloud"
            disabled={busy}
            onClick={handleRefresh}
          />
          <MenuRow
            icon={<Download size={17} />}
            label="Cadangkan Data"
            desc="Simpan salinan seluruh data keluarga"
            disabled={busy || isRestoring}
            onClick={handleBackup}
          />
          <MenuRow
            icon={<Upload size={17} />}
            label={isRestoring ? "Memulihkan…" : "Pulihkan Data"}
            desc="Gabungkan data dari file cadangan"
            disabled={busy || isRestoring}
            onClick={() => fileInputRef.current?.click()}
          />
        </div>

        {/* Kunci & Keamanan */}
        <div className="space-y-2">
          <SectionTitle>Kunci & Keamanan</SectionTitle>

          <MenuRow
            icon={<KeyRound size={17} />}
            label={pinRegistered ? "Ubah PIN (6 Digit)" : "Pasang PIN (Wajib)"}
            desc={pinRegistered ? "PIN aktif melindungi aplikasi" : "Belum ada PIN di perangkat ini"}
            badge={pinRegistered ? "Aktif" : "Nihil"}
            onClick={handleOpenPinModal}
          />
          <MenuRow
            icon={<Fingerprint size={17} />}
            label={bioRegistered ? "Hapus Biometrik" : "Daftar Face ID / Jari"}
            desc={
              !bioSupported
                ? "Sensor tidak tersedia di perangkat ini"
                : bioRegistered
                ? "Buka kunci dengan Face ID / sidik jari"
                : "Daftarkan sensor untuk buka kunci cepat"
            }
            badge={!bioSupported ? "Terkunci" : bioRegistered ? "Aktif" : "Mati"}
            disabled={!bioSupported}
            onClick={handleToggleBiometric}
          />
        </div>

        {/* Keluar */}
        <div className="space-y-2">
          <SectionTitle>Akun</SectionTitle>
          {confirmOut ? (
            <Card className="bg-destructive/10 border border-destructive/20 p-4 text-center space-y-2.5">
              <p className="text-[13px] text-destructive font-medium">
                Yakin keluar dari Rumahku? Data keluarga tetap tersimpan dan kamu bisa masuk lagi kapan saja.
              </p>
              <div className="flex gap-2">
                <Btn variant="secondary" className="flex-1" onClick={() => setConfirmOut(false)}>
                  Batal
                </Btn>
                <Btn className="flex-1" disabled={busy} onClick={signOut}>
                  {busy ? "…" : "Keluar"}
                </Btn>
              </div>
            </Card>
          ) : (
            <MenuRow
              icon={<LogOut size={17} />}
              label="Keluar dari Rumahku"
              desc="Sesi berakhir; data keluarga tetap aman"
              destructive
              onClick={() => setConfirmOut(true)}
            />
          )}
        </div>
      </Screen>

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
                  <span>Simpan PIN</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

function MenuRow({
  icon,
  label,
  desc,
  badge,
  destructive,
  disabled,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  desc?: string;
  badge?: string;
  destructive?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full bg-surface border border-line rounded-2xl p-3.5 flex items-center gap-3 text-left transition-all active:scale-[0.98] ${
        disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-sand/40"
      }`}
    >
      <span
        className={`w-9 h-9 shrink-0 rounded-full grid place-items-center ${
          destructive ? "bg-destructive/10 text-destructive" : "bg-sand/70 text-terra"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[13.5px] font-semibold ${destructive ? "text-destructive" : "text-ink"}`}>
          {label}
        </span>
        {desc && <span className="block text-[11px] text-muted mt-0.5">{desc}</span>}
      </span>
      {badge && (
        <span className="text-[10px] font-medium text-muted bg-sand px-2 py-0.5 rounded-full shrink-0">
          {badge}
        </span>
      )}
      <ChevronRight size={16} className="text-muted/60 shrink-0" />
    </button>
  );
}
