import { describe, expect, it } from "vitest";
import { fidyah, zakatFitrah, zakatMaal, zakatPenghasilan, zakatPertanian } from "./zakat";

describe("zakat", () => {
  it("fitrah dan fidyah mengalikan jumlah dengan tarif", () => {
    expect(zakatFitrah(4, 50_000)).toBe(200_000);
    expect(fidyah(3, 65_000)).toBe(195_000);
  });
  it("penghasilan wajib mulai dari nisab", () => {
    expect(zakatPenghasilan(7_640_143, 7_640_144).zakat).toBe(0);
    expect(zakatPenghasilan(10_000_000, 7_640_144).zakat).toBe(250_000);
  });
  it("maal perlu nisab, haul, dan harga emas", () => {
    expect(zakatMaal(200_000_000, 20_000_000, 2_000_000, true).zakat).toBe(4_500_000);
    expect(zakatMaal(200_000_000, 40_000_000, 2_000_000, true).zakat).toBe(0);
    expect(zakatMaal(200_000_000, 0, 2_000_000, false).zakat).toBe(0);
    expect(zakatMaal(200_000_000, 0, 0, true).zakat).toBe(0);
  });
  it("pertanian 5% atau 10% di atas nisab gabah", () => {
    expect(zakatPertanian(1000, 6000, true).zakat).toBe(300_000);
    expect(zakatPertanian(1000, 6000, false).zakat).toBe(600_000);
    expect(zakatPertanian(652, 6000, true).zakat).toBe(0);
  });
});
