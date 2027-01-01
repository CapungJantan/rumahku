import { describe, expect, it } from "vitest";
import { financeOverview } from "./finance-overview";
import type { Category, Tx, Wallet } from "./data";

const wallet: Wallet = { id: "a", initial_balance: 1000000, name: "Bank", kind: "bank", card_type: "DEBIT", color: "terra", created_at: "2026-01-01", family_id: "family", label: "", last4: "", owner_member_id: null, sort: 0, credit_limit: null, due_day: null, statement_day: null };
const category: Category = { id: "food", family_id: "family", kind: "expense", name: "Makan", budget: 15000 };
const tx: Tx = { id: "t", amount: 1000, fee: 0, category_id: "food", date: "2026-12-07", created_at: "2026-12-07T09:00:00Z", family_id: "family", wallet_id: "a", to_wallet_id: null, member_id: null, note: "Makan", type: "expense" };

describe("light financial payload, complete calculations", () => {
  it("limits previews to 20 but counts all 1005 ledger records in balances and budgets", () => {
    const ledger = Array.from({ length: 1005 }, (_, i) => ({ ...tx, id: String(i) }));
    const overview = financeOverview([wallet], [category], ledger, "2026-12");
    expect(overview.transactions).toHaveLength(20);
    expect(overview.walletBalances[0]?.balance).toBe(-5000);
    expect(overview.categoryBudgets[0]?.spent).toBe(1005000);
    expect(overview.categoryBudgets[0]?.status.over).toBe(true);
  });
  it("includes transfers and fees in balances without inflating spending", () => {
    const overview = financeOverview([wallet, { ...wallet, id: "b", initial_balance: 0 }], [], [{ ...tx, type: "transfer", amount: 200000, fee: 2500, to_wallet_id: "b" }], "2026-12");
    expect(overview.walletBalances.map((w) => w.balance)).toEqual([797500, 200000]);
    expect(overview.expenseMonth).toBe(2500);
  });
  it("includes old income in balances while restricting the six-month chart", () => {
    const overview = financeOverview([wallet], [], [{ ...tx, type: "income", amount: 150000, date: "2026-01-01" }, tx], "2026-12");
    expect(overview.walletBalances[0]?.balance).toBe(1149000);
    expect(overview.incomeMonth).toBe(0);
    expect(overview.monthlyChart.months.map((m) => m.key)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(overview.monthlyChart.months.at(-1)?.exp).toBe(1000);
  });
});