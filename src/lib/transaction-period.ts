import { z } from "zod";
import { toISODate } from "./format";

export const PERIODS = [
  ["all", "Semua Periode"], ["month", "Bulan Ini"], ["last-month", "Bulan Lalu"],
  ["three-months", "3 Bulan Terakhir"], ["year", "Tahun Ini"], ["last-year", "Tahun Lalu"], ["custom", "Kustom…"],
] as const;
export type Period = typeof PERIODS[number][0];
export function periodRange(period: Period, now: Date, start = "", end = "") {
  const y = now.getFullYear(), m = now.getMonth();
  switch (period) {
    case "month": return { startDate: toISODate(new Date(y, m, 1)), endDate: toISODate(new Date(y, m + 1, 0)) };
    case "last-month": return { startDate: toISODate(new Date(y, m - 1, 1)), endDate: toISODate(new Date(y, m, 0)) };
    case "three-months": return { startDate: toISODate(new Date(y, m - 2, 1)), endDate: toISODate(new Date(y, m + 1, 0)) };
    case "year": return { startDate: `${y}-01-01`, endDate: `${y}-12-31` };
    case "last-year": return { startDate: `${y - 1}-01-01`, endDate: `${y - 1}-12-31` };
    case "custom": return { startDate: start, endDate: end };
    default: return { startDate: "", endDate: "" };
  }
}
const date = z.string().refine((s) => !s || (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s), "Tanggal tidak valid");
export const historySchema = z.object({
  page: z.number().int().min(0).max(100000),
  type: z.enum(["all", "income", "expense", "transfer"]),
  date: date.default(""),
  startDate: date.default(""), endDate: date.default(""),
  walletId: z.union([z.literal(""), z.string().uuid()]).default(""),
  categoryId: z.union([z.literal(""), z.string().uuid()]).default(""),
  search: z.string().max(120),
}).refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, "Tanggal akhir harus setelah tanggal awal");
export type HistoryFilter = z.input<typeof historySchema>;

export async function collectHistory<T>(read: (page: number) => Promise<{ rows: T[]; hasNext: boolean }>): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; ; page++) {
    const result = await read(page);
    rows.push(...result.rows);
    if (!result.hasNext) return rows;
  }
}
