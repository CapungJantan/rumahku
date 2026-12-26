import type { Wallet } from "./data";
import { rp, toISODate } from "./format";

/** Kolom kartu kredit. Kosong selama migrasi database belum dijalankan. */
export type CardFields = { credit_limit?: number | null; statement_day?: number | null; due_day?: number | null };
export type WalletWithBalance = Wallet & CardFields & { balance: number };

export const CARD_KIND = "Kartu Kredit";
export const WALLET_GROUPS = [
  { id: "bank", title: "Bank" },
  { id: "ewallet", title: "Wallet" },
  { id: "card", title: "Kartu Kredit" },
  { id: "cash", title: "Kas" },
] as const;
export type WalletGroup = (typeof WALLET_GROUPS)[number]["id"];

export function walletGroup(kind: string): WalletGroup {
  const k = kind.toLowerCase();
  if (k === CARD_KIND.toLowerCase()) return "card";
  if (k === "cash" || k === "tunai" || k === "kas") return "cash";
  if (k === "ewallet" || k === "e-wallet") return "ewallet";
  return "bank";
}

export const isCard = (w: { kind: string }) => walletGroup(w.kind) === "card";

/** Saldo uang milik sendiri; kartu kredit adalah utang, jadi tidak ikut. */
export const cashTotal = (wallets: { kind: string; balance: number }[]) =>
  wallets.reduce((sum, w) => sum + (isCard(w) ? 0 : w.balance), 0);

export const cardDebtTotal = (wallets: { kind: string; balance: number }[]) =>
  wallets.reduce((sum, w) => sum + (isCard(w) ? Math.max(0, -w.balance) : 0), 0);

/** Kartu disimpan sebagai dompet bersaldo minus: minus = tagihan. */
export function cardStatus(w: CardFields & { balance: number }) {
  const limit = Number(w.credit_limit ?? 0);
  return { debt: Math.max(0, -w.balance), limit, remaining: limit ? limit + w.balance : null };
}

export function walletHint(w: WalletWithBalance, money: (n: number) => string = rp): string {
  if (!isCard(w)) return money(w.balance);
  const { debt, remaining } = cardStatus(w);
  return remaining === null ? `Tagihan ${money(debt)}` : `Sisa limit ${money(remaining)}`;
}

/** Tanggal jatuh tempo berikutnya; tanggal 29–31 mengikuti akhir bulan. */
export function nextDueDate(dueDay: number, today = new Date()): { date: string; days: number } {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const at = (offset: number) => {
    const last = new Date(start.getFullYear(), start.getMonth() + offset + 1, 0).getDate();
    return new Date(start.getFullYear(), start.getMonth() + offset, Math.min(dueDay, last));
  };
  const due = at(0) >= start ? at(0) : at(1);
  return { date: toISODate(due), days: Math.round((due.getTime() - start.getTime()) / 86_400_000) };
}
