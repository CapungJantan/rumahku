import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Fingerprint, KeyRound, Lock, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  checkBiometricAvailability,
  hasBiometricRegistered,
  hasPinRegistered,
  registerBiometric,
  removeBiometric,
  removePin,
  savePin,
  syncPinFromCloud,
  verifyPin,
} from "@/lib/security-auth";
import { AUTO_LOCK_OPTIONS, getAutoLockMs, setAutoLockMs } from "@/lib/auto-lock";
import { Btn, Chip, Sheet, TextInput } from "@/components/app/ui";
import { MenuRow } from "@/components/app/menu-row";

type View = "menu" | "pin" | "remove-pin" | "password";
type PinStep = "current" | "new" | "confirm";

const PIN_HINT: Record<PinStep, string> = {
  current: "Masukkan PIN yang sekarang dipakai.",
  new: "Masukkan 6 digit angka rahasia yang baru.",
  confirm: "Masukkan kembali 6 digit angka tadi.",
};

export function SecuritySheet({
  open,
  onClose,
  userId,
}: {
  open: boolean;
  onClose: () => void;
  userId: string | undefined;
}) {
  const [view, setView] = useState<View>("menu");
  const [bioSupported, setBioSupported] = useState(false);
  const [bioRegistered, setBioRegistered] = useState(false);
  const [pinRegistered, setPinRegistered] = useState(false);
  const [autoLock, setAutoLock] = useState<number>(AUTO_LOCK_OPTIONS[0].ms);
  const [pinStep, setPinStep] = useState<PinStep>("new");
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !userId) return;
    setView("menu");
    setAutoLock(getAutoLockMs());
    void checkBiometricAvailability().then(setBioSupported);
    setBioRegistered(hasBiometricRegistered(userId));
    const local = hasPinRegistered(userId);
    setPinRegistered(local);
    if (!local) void syncPinFromCloud(userId).then((has) => has && setPinRegistered(true));
  }, [open, userId]);

  const show = (next: View) => {
    setPin("");
    setNewPin("");
    setOldPassword("");
    setPassword("");
    setPasswordAgain("");
    setPinStep(next === "remove-pin" || (next === "pin" && pinRegistered) ? "current" : "new");
    setView(next);
  };

  async function submitPin(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !/^\d{6}$/.test(pin)) return;
    setBusy(true);
    try {
      if (pinStep === "current") {
        if (!(await verifyPin(pin, userId))) {
          toast.error("PIN salah.");
        } else if (view === "remove-pin") {
          if (await removePin(userId)) {
            setPinRegistered(false);
            setView("menu");
            toast.success("PIN dihapus.");
          } else {
            toast.error("PIN belum bisa dihapus dari akun. Coba lagi.");
          }
        } else {
          setPinStep("new");
        }
      } else if (pinStep === "new") {
        setNewPin(pin);
        setPinStep("confirm");
      } else if (pin !== newPin) {
        toast.error("Konfirmasi PIN tidak cocok.");
      } else {
        await savePin(pin, userId);
        setPinRegistered(true);
        setView("menu");
        toast.success("PIN 6 digit berhasil disimpan.");
      }
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) return void toast.error("Kata sandi baru minimal 6 karakter.");
    if (password !== passwordAgain) return void toast.error("Ulangi kata sandi tidak cocok.");
    setBusy(true);
    try {
      const { data } = await supabase.auth.getUser();
      const email = data.user?.email;
      const providers: string[] = data.user?.app_metadata?.["providers"] ?? [];
      if (!email || !providers.includes("email")) {
        toast.error("Akun ini masuk lewat Google atau Apple. Kata sandinya diatur di sana.");
        return;
      }
      const check = await supabase.auth.signInWithPassword({ email, password: oldPassword });
      if (check.error) {
        toast.error("Kata sandi lama salah.");
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error("Kata sandi belum bisa diubah. Coba kata sandi lain.");
        return;
      }
      setView("menu");
      toast.success("Kata sandi diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleBiometric() {
    if (!userId || !bioSupported) return;
    if (bioRegistered) {
      removeBiometric(userId);
      setBioRegistered(false);
      toast.success("Biometrik dinonaktifkan.");
    } else if (await registerBiometric(userId, "")) {
      setBioRegistered(true);
      toast.success("Face ID / Sidik Jari berhasil didaftarkan.");
    } else {
      toast.error("Pendaftaran biometrik dibatalkan atau tidak didukung.");
    }
  }

  const title =
    view === "pin"
      ? pinRegistered
        ? "Ubah PIN"
        : "Pasang PIN"
      : view === "remove-pin"
        ? "Hapus PIN"
        : view === "password"
          ? "Ubah Kata Sandi"
          : "Keamanan";

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {view === "menu" && (
        <div className="space-y-2">
          <MenuRow
            icon={<KeyRound size={17} />}
            label={pinRegistered ? "Ubah PIN (6 Digit)" : "Pasang PIN (6 Digit)"}
            desc={pinRegistered ? "PIN aktif melindungi aplikasi" : "Belum ada PIN"}
            badge={pinRegistered ? "Aktif" : "Nihil"}
            onClick={() => show("pin")}
          />
          {pinRegistered && (
            <MenuRow
              icon={<Trash2 size={17} />}
              label="Hapus PIN"
              destructive
              onClick={() => show("remove-pin")}
            />
          )}
          <MenuRow
            icon={<Fingerprint size={17} />}
            label={bioRegistered ? "Hapus Biometrik" : "Daftar Face ID / Jari"}
            desc={
              bioSupported
                ? "Buka kunci dengan sensor perangkat"
                : "Sensor tidak tersedia di perangkat ini"
            }
            badge={!bioSupported ? "Terkunci" : bioRegistered ? "Aktif" : "Mati"}
            disabled={!bioSupported}
            onClick={toggleBiometric}
          />
          <MenuRow
            icon={<Lock size={17} />}
            label="Ubah Kata Sandi"
            onClick={() => show("password")}
          />

          <div className="pt-2">
            <p className="text-[13.5px] font-medium text-ink">Kunci otomatis</p>
            <p className="text-[11px] text-muted mt-0.5">
              {pinRegistered || bioRegistered
                ? "Kunci aplikasi bila tidak dipakai selama:"
                : "Aktif setelah PIN atau biometrik dipasang."}
            </p>
            <div className="flex gap-1.5 mt-2">
              {AUTO_LOCK_OPTIONS.map((o) => (
                <Chip
                  key={o.ms}
                  active={autoLock === o.ms}
                  className="flex-1 border border-line"
                  onClick={() => {
                    setAutoLockMs(o.ms);
                    setAutoLock(o.ms);
                  }}
                >
                  {o.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      )}

      {(view === "pin" || view === "remove-pin") && (
        <form onSubmit={submitPin} className="space-y-4">
          <p className="text-[12px] text-muted text-center">{PIN_HINT[pinStep]}</p>
          <TextInput
            key={pinStep}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="••••••"
            aria-label="PIN 6 digit"
            className="text-center text-2xl tracking-[0.4em]"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
          <div className="flex gap-2">
            <Btn
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setView("menu")}
            >
              Batal
            </Btn>
            <Btn type="submit" className="flex-1" disabled={busy || pin.length !== 6}>
              {view === "remove-pin"
                ? "Hapus PIN"
                : pinStep === "confirm"
                  ? "Simpan PIN"
                  : "Lanjut"}
            </Btn>
          </div>
        </form>
      )}

      {view === "password" && (
        <form onSubmit={submitPassword} className="space-y-3">
          <TextInput
            type="password"
            autoComplete="current-password"
            required
            placeholder="Kata sandi lama"
            aria-label="Kata sandi lama"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
          />
          <TextInput
            type="password"
            autoComplete="new-password"
            required
            placeholder="Kata sandi baru"
            aria-label="Kata sandi baru"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <TextInput
            type="password"
            autoComplete="new-password"
            required
            placeholder="Ulangi kata sandi baru"
            aria-label="Ulangi kata sandi baru"
            value={passwordAgain}
            onChange={(e) => setPasswordAgain(e.target.value)}
          />
          <div className="flex gap-2 pt-1">
            <Btn
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setView("menu")}
            >
              Batal
            </Btn>
            <Btn type="submit" className="flex-1" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan"}
            </Btn>
          </div>
        </form>
      )}
    </Sheet>
  );
}
