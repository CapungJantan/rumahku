import { describe, expect, it } from "vitest";
import { nextCatatMode } from "./quick-catat";

describe("giliran menu catat cepat", () => {
  it("sentuhan pertama membuka pemasukan", () => {
    expect(nextCatatMode(null)).toBe("income");
  });
  it("bergiliran pemasukan, pengeluaran, transfer, lalu kembali ke pemasukan", () => {
    expect(nextCatatMode("income")).toBe("expense");
    expect(nextCatatMode("expense")).toBe("transfer");
    expect(nextCatatMode("transfer")).toBe("income");
  });
});
