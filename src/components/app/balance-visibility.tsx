import { useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Money } from "@/components/app/money";

const listeners = new Set<() => void>();
let visible = false;

/** Saldo selalu mulai tersembunyi; pilihan mata tidak disimpan di perangkat. */
const read = () => visible;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setVisible(next: boolean) {
  if (visible === next) return;
  visible = next;
  listeners.forEach((l) => l());
}

export const hideBalances = () => setVisible(false);
const toggle = () => setVisible(!visible);

// Anti intip: sembunyikan begitu aplikasi ditinggalkan (pindah aplikasi, layar mati, atau ditutup)
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hideBalances();
  });
  window.addEventListener("pagehide", hideBalances);
}

export const useBalanceVisible = () => useSyncExternalStore(subscribe, read, () => false);

/** Angka rupiah yang ikut disembunyikan oleh tombol mata. */
export function Balance(props: Parameters<typeof Money>[0]) {
  return useBalanceVisible() ? <Money {...props} /> : <span className="font-num" aria-label="Saldo disembunyikan">Rp ••••••</span>;
}

export function BalanceToggle() {
  const shown = useBalanceVisible();
  const Icon = shown ? Eye : EyeOff;
  return (
    <button type="button" onClick={toggle} aria-label={shown ? "Sembunyikan saldo" : "Tampilkan saldo"} aria-pressed={shown}
      className="w-9 h-9 shrink-0 grid place-items-center rounded-full text-muted hover:text-ink active:scale-95 transition">
      <Icon size={18} />
    </button>
  );
}
