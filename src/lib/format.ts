export const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
export const BLN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
export const HARI = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];

export function rp(n: number): string {
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${n < 0 ? "−" : ""}Rp\u00a0${s}`;
}
/** Compact rupiah: Rp 42,9jt / Rp 1,4jt / Rp 320rb. Spasinya tak terpisah agar tidak pindah baris. */
export function rpShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1e9) return `${sign}Rp\u00a0${(a / 1e9).toFixed(1).replace(".", ",").replace(",0", "")}M`;
  if (a >= 1e6) return `${sign}Rp\u00a0${(a / 1e6).toFixed(1).replace(".", ",").replace(",0", "")}jt`;
  if (a >= 1e3) return `${sign}Rp\u00a0${Math.round(a / 1e3)}rb`;
  return `${sign}Rp\u00a0${a}`;
}
export function parseAmount(s: string): number {
  return Number(s.replace(/[^\d]/g, "")) || 0;
}
export function fmtAmountInput(s: string): string {
  const n = parseAmount(s);
  return n ? n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "";
}
export function toISODate(d: Date): string {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function parseDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}
export function longDate(d: Date): string { return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; }
export function shortDate(d: Date): string { return `${d.getDate()} ${BLN[d.getMonth()]}`; }
export function dayLong(d: Date): string { return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`; }
export function hhmm(d: Date): string { return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`; }
export function relDay(s: string): string {
  const today = toISODate(new Date());
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (s === today) return "Hari ini";
  if (s === toISODate(y)) return "Kemarin";
  return longDate(parseDate(s));
}
export function greeting(h = new Date().getHours()): string {
  if (h < 11) return "Selamat pagi,";
  if (h < 15) return "Selamat siang,";
  if (h < 18) return "Selamat sore,";
  return "Selamat malam,";
}
export function initial(name?: string | null): string { return (name ?? "?").trim().charAt(0).toUpperCase() || "?"; }
