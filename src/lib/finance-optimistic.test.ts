import { describe, expect, it } from "vitest";
import { applyOptimisticTx } from "./finance-optimistic";
import type { Tx } from "./data";

const base = {
  walletBalances: [{ id: "a", balance: 100000 }, { id: "b", balance: 50000 }],
  transactions: [] as Tx[],
  incomeMonth: 0,
  expenseMonth: 0,
};
const tx = (p: Partial<Tx>) => ({ id: "t", amount: 0, fee: 0, date: "2026-12-08", created_at: "2026-12-08T00:00:00Z", wallet_id: "a", to_wallet_id: null, type: "expense", ...p }) as Tx;

describe("applyOptimisticTx", () => {
  it("expense lowers wallet balance and month spending immediately", () => {
    const r = applyOptimisticTx(base, tx({ amount: 30000 }), "2026-12");
    expect(r.walletBalances[0]?.balance).toBe(70000);
    expect(r.expenseMonth).toBe(30000);
    expect(r.transactions).toHaveLength(1);
  });
  it("transfer moves money and counts the fee as spending", () => {
    const r = applyOptimisticTx(base, tx({ type: "transfer", amount: 20000, fee: 2500, to_wallet_id: "b" }), "2026-12");
    expect(r.walletBalances[0]?.balance).toBe(77500);
    expect(r.walletBalances[1]?.balance).toBe(70000);
    expect(r.expenseMonth).toBe(2500);
  });
  it("income from another month changes balance but not this month's income", () => {
    const r = applyOptimisticTx(base, tx({ type: "income", amount: 10000, date: "2026-11-30" }), "2026-12");
    expect(r.walletBalances[0]?.balance).toBe(110000);
    expect(r.incomeMonth).toBe(0);
  });
});
