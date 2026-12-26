import { describe, expect, it } from "vitest";
import { budgetNote, buildReport, heatLevel, shiftMonth } from "./report";

const tx = (o: Record<string, unknown>) =>
  ({ id: "x", type: "expense", amount: 0, fee: 0, wallet_id: "a", to_wallet_id: null, category_id: null, date: "2026-12-15", created_at: "1", note: null, ...o }) as never;
const wallets = [{ id: "a", name: "Bank" }, { id: "b", name: "Tunai" }] as never[];
const categories = [{ id: "m", name: "Makanan", budget: 500 }, { id: "g", name: "Gaji", budget: 0 }, { id: "p", name: "Pendidikan", budget: 100 }] as never[];

describe("report", () => {
  const r = buildReport(
    [
      tx({ type: "income", amount: 1000, category_id: "g" }),
      tx({ amount: 600, category_id: "m" }),
      tx({ type: "transfer", amount: 200, fee: 5, to_wallet_id: "b" }),
      tx({ amount: 50, date: "2026-11-01" }),
    ],
    wallets,
    categories,
    "2026-12",
  );
  it("counts transfer fees but not transferred amounts", () => {
    expect([r.totalIncome, r.totalExpense]).toEqual([1000, 605]);
    expect(r.trend.map((p) => p.expense)).toEqual([0, 0, 0, 0, 50, 605]);
    expect(r.days.get("2026-12-15")).toEqual({ income: 1000, expense: 605 });
  });
  it("recaps categories with budgets and wallets", () => {
    expect(r.expenseCategories.map((c) => [c.name, c.amount, c.budget])).toEqual([
      ["Makanan", 600, 500],
      ["Biaya transfer", 5, 0],
      ["Pendidikan", 0, 100],
    ]);
    expect(r.wallets).toEqual([
      { id: "a", name: "Bank", income: 1000, expense: 605, transferIn: 0, transferOut: 200 },
      { id: "b", name: "Tunai", income: 0, expense: 0, transferIn: 200, transferOut: 0 },
    ]);
  });
  it("grades daily values", () => {
    expect([0, 1, 200, 201, 1000].map((v) => heatLevel(v, 1000))).toEqual([0, 1, 1, 2, 5]);
  });
  it("crosses years and describes budgets", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(budgetNote(600, 500, String)).toBe("Lewat 100");
  });
});
