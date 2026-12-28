import { describe, expect, it } from "vitest";
import { assetValue, goldValue, isMissingTable, parseGoldSpot, proposedTotal } from "./assets";

describe("aset", () => {
  it("menghitung emas sesuai kadar", () => {
    expect(goldValue(10, 24, 2_000_000)).toBe(20_000_000);
    expect(goldValue(10, 18, 2_000_000)).toBe(15_000_000);
  });
  it("memakai nilai tersimpan bila harga emas tidak ada", () => {
    const a = { category: "emas" as const, value: 5, gold_grams: 2, gold_karat: 24 };
    expect(assetValue(a, null)).toBe(5);
    expect(assetValue(a, 100)).toBe(200);
  });
  it("menjumlah usulan saja", () => {
    expect(
      proposedTotal([
        { status: "usulan", cost: 10 },
        { status: "selesai", cost: 99 },
      ]),
    ).toBe(10);
  });
  it("menolak jawaban harga dengan mata uang atau satuan lain", () => {
    expect(parseGoldSpot({ xau: { price: 2300000.4, currency: "IDR", unit: "gram" } }).price).toBe(
      2300000,
    );
    expect(() => parseGoldSpot({ xau: { price: 4000, currency: "USD", unit: "oz" } })).toThrow();
    expect(() => parseGoldSpot({})).toThrow();
  });
  it("mengenali tabel yang belum dibuat", () => {
    expect(isMissingTable({ code: "PGRST205" })).toBe(true);
    expect(isMissingTable({ code: "42501" })).toBe(false);
  });
});
