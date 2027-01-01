import { describe, expect, it } from "vitest";
import { debtRemaining, debtTotals, nextDue } from "./debts";

describe("utang & piutang", () => {
  it("sisa = total dikurangi terbayar, minimal nol", () => {
    expect(debtRemaining({ total: 35_000_000, paid: 12_000_000 })).toBe(23_000_000);
    expect(debtRemaining({ total: 100, paid: 150 })).toBe(0);
  });
  it("memisahkan sisa hutang dan sisa piutang", () => {
    expect(debtTotals([
      { direction: "hutang", total: 8_000_000, paid: 0 },
      { direction: "hutang", total: 35_000_000, paid: 12_000_000 },
      { direction: "piutang", total: 5_500_000, paid: 0 },
    ])).toEqual({ hutang: 31_000_000, piutang: 5_500_000 });
  });
});

describe("nextDue", () => {
  it("menggeser cicilan ke bulan berjalan dan memotong ke akhir bulan", () => {
    expect(nextDue({ due_date: "2026-10-05", installment: 500_000 }, "2027-01-01")).toBe("2027-01-05");
    expect(nextDue({ due_date: "2027-01-31", installment: 500_000 }, "2027-02-10")).toBe("2027-02-28");
  });
  it("membiarkan pinjaman tanpa cicilan pada tanggal aslinya", () => {
    expect(nextDue({ due_date: "2026-10-05", installment: 0 }, "2027-01-01")).toBe("2026-10-05");
  });
});
