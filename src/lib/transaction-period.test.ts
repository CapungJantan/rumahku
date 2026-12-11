import { describe, it, expect } from "vitest";
import { periodRange, historySchema, collectHistory } from "./transaction-period";

describe("periode riwayat", () => {
  const now = new Date(2026, 0, 15);
  it("semua periode tidak membatasi tanggal", () => expect(periodRange("all", now)).toEqual({ startDate: "", endDate: "" }));
  it("bulan ini mencakup tanggal pertama sampai terakhir", () => expect(periodRange("month", now)).toEqual({ startDate: "2026-01-01", endDate: "2026-01-31" }));
  it("bulan lalu melewati pergantian tahun", () => expect(periodRange("last-month", now)).toEqual({ startDate: "2025-12-01", endDate: "2025-12-31" }));
  it("3 bulan terakhir mencakup bulan ini dan dua bulan sebelumnya", () => expect(periodRange("three-months", now)).toEqual({ startDate: "2025-11-01", endDate: "2026-01-31" }));
  it("tahun ini dari Januari sampai Desember", () => expect(periodRange("year", now)).toEqual({ startDate: "2026-01-01", endDate: "2026-12-31" }));
  it("tahun lalu dari Januari sampai Desember", () => expect(periodRange("last-year", now)).toEqual({ startDate: "2025-01-01", endDate: "2025-12-31" }));
  it("kustom mempertahankan kedua batas tanggal", () => expect(periodRange("custom", now, "2024-02-29", "2024-03-01")).toEqual({ startDate: "2024-02-29", endDate: "2024-03-01" }));
  it("menolak rentang terbalik dan tanggal yang tidak ada", () => {
    const base = { page: 0, type: "all", search: "" };
    expect(historySchema.safeParse({ ...base, startDate: "2026-12-31", endDate: "2026-01-01" }).success).toBe(false);
    expect(historySchema.safeParse({ ...base, startDate: "2026-02-30" }).success).toBe(false);
  });
  it("ekspor mengambil seluruh halaman bukan hanya halaman tampilan", async () => {
    const calls: number[] = [];
    const rows = await collectHistory(async (page) => { calls.push(page); return { rows: page === 0 ? Array.from({ length: 20 }, (_, i) => i) : [20, 21], hasNext: page === 0 }; });
    expect(rows).toEqual(Array.from({ length: 22 }, (_, i) => i)); expect(calls).toEqual([0, 1]);
  });
  it("tidak mengembalikan ekspor parsial saat halaman gagal", async () => {
    await expect(collectHistory(async (page) => { if (page === 1) throw new Error("offline"); return { rows: [1], hasNext: true }; })).rejects.toThrow("offline");
  });
});
