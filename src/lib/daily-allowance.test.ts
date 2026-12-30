import { describe, expect, it } from "vitest";
import { dailyAllowance } from "./daily-allowance";

const cat = {
  id: "a",
  name: "Makan",
  budget: 310000,
  spent: 30000,
  spentByDay: { "2026-12-22": 10000 },
};

describe("dailyAllowance", () => {
  it("membagi sisa anggaran dengan sisa hari termasuk hari ini", () => {
    const result = dailyAllowance([cat], "2026-12-22");
    expect(result.daysLeft).toBe(10);
    expect(result.quota).toBe(29000);
    expect(result.left).toBe(19000);
  });
  it("melewati kategori tanpa anggaran", () => {
    expect(dailyAllowance([{ ...cat, budget: 0 }], "2026-12-22").items).toEqual([]);
  });
  it("tidak memberi jatah bila anggaran bulan sudah habis", () => {
    const result = dailyAllowance([{ ...cat, spent: 400000, spentByDay: {} }], "2026-12-31");
    expect(result.quota).toBe(0);
  });
});
