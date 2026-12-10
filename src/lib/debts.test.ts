import { describe, expect, it } from "vitest";
import { debtRemaining, debtTotals } from "./debts";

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
