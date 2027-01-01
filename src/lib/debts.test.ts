import { describe, expect, it } from "vitest";
import { debtRemaining, debtTotals, addMonths } from "./debts";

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

describe("addMonths", () => {
  it("melewati pergantian tahun dan memotong ke akhir bulan", () => {
    expect(addMonths("2026-12-03", 1)).toBe("2027-01-03");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
  });
});
