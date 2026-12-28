import { describe, expect, it } from "vitest";
import {
  assetValue,
  goldValue,
  isMissingTable,
  parseAntamPrice,
  parseGoldSpot,
  proposedTotal,
} from "./assets";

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

  const antam = {
    material: "gold",
    materialType: "Antam",
    weight: 1,
    currency: "IDR",
    sellPrice: 2000,
    buybackPrice: 1800,
    recordedDate: "2026-12-28",
  };
  const parse = (row: object) =>
    parseAntamPrice(
      { timestamp: "2026-12-29T01:00:00Z", data: [row] },
      "sumber",
      "https://example.com",
    );

  it("memakai buyback dan tanggal harga dari sumber", () => {
    expect(parse(antam)).toMatchObject({
      price: 1800,
      sellPrice: 2000,
      buybackPrice: 1800,
      at: "2026-12-28",
    });
  });
  it("memakai harga jual bila buyback kosong", () => {
    expect(parse({ ...antam, buybackPrice: 0 })).toMatchObject({ price: 2000, buybackPrice: null });
  });
  it("menolak data yang bukan Antam 1 gram dalam Rupiah", () => {
    expect(() => parse({ ...antam, materialType: "UBS" })).toThrow();
    expect(() => parse({ ...antam, weight: 5 })).toThrow();
    expect(() => parse({ ...antam, currency: "USD" })).toThrow();
  });
});
