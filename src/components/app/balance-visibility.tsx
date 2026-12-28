import { useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Money } from "@/components/app/money";

const KEY = "rumahku:saldo-terlihat";
const listeners = new Set<() => void>();
let visible: boolean | undefined;

/** Saldo tersembunyi sampai pengguna membuka mata; pilihannya diingat di perangkat ini. */
function read() {
  if (visible === undefined) {
    try { visible = localStorage.getItem(KEY) === "1"; } catch { visible = false; }
  }
  return visible;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function toggle() {
  visible = !read();
  try { localStorage.setItem(KEY, visible ? "1" : "0"); } catch { /* tetap berlaku selama halaman terbuka */ }
  listeners.forEach((l) => l());
}

const useBalanceVisible = () => useSyncExternalStore(subscribe, read, () => false);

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
