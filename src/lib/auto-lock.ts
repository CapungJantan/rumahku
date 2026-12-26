/** Pilihan jeda sebelum aplikasi terkunci. Disimpan per perangkat. */
export const AUTO_LOCK_OPTIONS = [
  { ms: 30_000, label: "30 detik" },
  { ms: 60_000, label: "1 menit" },
  { ms: 300_000, label: "5 menit" },
] as const;

const KEY = "rumahku_auto_lock_ms";

export function getAutoLockMs(): number {
  try {
    const saved = Number(localStorage.getItem(KEY));
    if (AUTO_LOCK_OPTIONS.some((o) => o.ms === saved)) return saved;
  } catch {
    // penyimpanan tidak tersedia: pakai bawaan
  }
  return AUTO_LOCK_OPTIONS[0].ms;
}

export function setAutoLockMs(ms: number): void {
  try {
    localStorage.setItem(KEY, String(ms));
  } catch {
    // penyimpanan tidak tersedia
  }
}
