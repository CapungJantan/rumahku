import { describe, expect, it } from "vitest";
import { budgetPeriod, budgetStatus, goalPct, walletBalance } from "./finance";

const base = { fee: 0, to_wallet_id: null, date: "2026-12-06", category_id: null };

describe("wallet balance", () => {
  it("transfers move money between wallets and the admin fee leaves the source wallet", () => {
    const txs = [{ ...base, type: "transfer", amount: 2_000_000, fee: 2_500, wallet_id: "bca", to_wallet_id: "gopay" }];
    expect(walletBalance({ id: "bca", initial_balance: 5_000_000 }, txs)).toBe(2_997_500);
    expect(walletBalance({ id: "gopay", initial_balance: 0 }, txs)).toBe(2_000_000);
  });
  it("income adds and expense subtracts", () => {
    const txs = [{ ...base, type: "income", amount: 15_000_000, wallet_id: "a" }, { ...base, type: "expense", amount: 118_000, wallet_id: "a" }];
    expect(walletBalance({ id: "a", initial_balance: 0 }, txs)).toBe(14_882_000);
  });
});

describe("budget", () => {
  it("period is 21 Nov – 20 Dec for 6 Dec 2026", () => {
    const p = budgetPeriod(new Date(2026, 11, 6));
    expect([p.start.getMonth(), p.start.getDate(), p.end.getMonth(), p.end.getDate()]).toEqual([10, 21, 11, 20]);
  });
  it("over budget by 83% when 2.192.000 spent of 1.200.000", () => {
    expect(budgetStatus(2_192_000, 1_200_000).overPct).toBe(83);
  });
  it("remaining 709.000 when 2.791.000 spent of 3.500.000", () => {
    const s = budgetStatus(2_791_000, 3_500_000);
    expect([s.over, s.remaining]).toEqual([false, 709_000]);
  });
  it("goal progress 25% for 3.8jt of 15jt", () => {
    expect(goalPct(3_800_000, 15_000_000)).toBe(25);
  });
});
