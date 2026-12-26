import { describe, expect, it } from "vitest";
import { cardStatus, cashTotal, nextDueDate, walletGroup } from "./wallet";

describe("wallet", () => {
  it("groups old and new kinds", () => {
    expect(["Bank", "bank", "ewallet", "Tunai", "cash", "Kartu Kredit"].map(walletGroup)).toEqual(["bank", "bank", "ewallet", "cash", "cash", "card"]);
  });
  it("treats a card as debt against its limit", () => {
    expect(cardStatus({ balance: -300, credit_limit: 1000 })).toEqual({ debt: 300, limit: 1000, remaining: 700 });
    expect(cashTotal([{ kind: "bank", balance: 500 }, { kind: "Kartu Kredit", balance: -300 }])).toBe(500);
  });
  it("finds the next due date across short months and years", () => {
    expect(nextDueDate(31, new Date(2027, 1, 10))).toEqual({ date: "2027-02-28", days: 18 });
    expect(nextDueDate(5, new Date(2026, 11, 26))).toEqual({ date: "2027-01-05", days: 10 });
  });
});
