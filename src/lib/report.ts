import type { Category, Tx, Wallet } from "./data";
import { BULAN } from "./format";

/** Kunci bulan "YYYY-MM", digeser `delta` bulan. */
export function shiftMonth(month: string, delta: number): string {
  const [y = 0, m = 1] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthName(month: string): string {
  const [y = 0, m = 1] = month.split("-").map(Number);
  return `${BULAN[m - 1]} ${y}`;
}

export type CategoryRecap = { name: string; amount: number; pct: number; budget: number };
export type WalletRecap = { id: string; name: string; income: number; expense: number; transferIn: number; transferOut: number };
export type Report = ReturnType<typeof buildReport>;

/** Biaya transfer dihitung pengeluaran; nominal transfer bukan pemasukan/pengeluaran. */
export function buildReport(ledger: Tx[], wallets: Wallet[], categories: Category[], month: string) {
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = shiftMonth(month, i - 5);
    return { key, label: monthName(key).slice(0, 3), income: 0, expense: 0 };
  });
  const days = new Map<string, { income: number; expense: number }>();
  const incomeCat = new Map<string, number>();
  const expenseCat = new Map<string, number>();
  const perWallet = new Map<string, WalletRecap>(
    wallets.map((w) => [w.id, { id: w.id, name: w.name, income: 0, expense: 0, transferIn: 0, transferOut: 0 }]),
  );
  const rows: Tx[] = [];
  const add = (map: Map<string, number>, key: string, value: number) => map.set(key, (map.get(key) ?? 0) + value);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const catName = (id: string | null) => (id ? names.get(id) : undefined) ?? "Tanpa kategori";

  for (const t of ledger) {
    const key = t.date.slice(0, 7);
    const amount = Number(t.amount);
    const income = t.type === "income" ? amount : 0;
    const expense = t.type === "expense" ? amount : t.type === "transfer" ? Number(t.fee) : 0;
    const point = trend.find((p) => p.key === key);
    if (point) {
      point.income += income;
      point.expense += expense;
    }
    if (key !== month) continue;
    rows.push(t);
    const day = days.get(t.date) ?? { income: 0, expense: 0 };
    days.set(t.date, { income: day.income + income, expense: day.expense + expense });
    if (income) add(incomeCat, catName(t.category_id), income);
    if (expense) add(expenseCat, t.type === "transfer" ? "Biaya transfer" : catName(t.category_id), expense);
    const from = perWallet.get(t.wallet_id);
    if (from) {
      from.income += income;
      from.expense += expense;
      if (t.type === "transfer") from.transferOut += amount;
    }
    const to = t.type === "transfer" && t.to_wallet_id ? perWallet.get(t.to_wallet_id) : undefined;
    if (to) to.transferIn += amount;
  }

  const totalIncome = trend[5]?.income ?? 0;
  const totalExpense = trend[5]?.expense ?? 0;
  const budgets = new Map<string, number>();
  for (const c of categories) if (Number(c.budget) > 0) add(budgets, c.name, Number(c.budget));
  const recap = (map: Map<string, number>, total: number, budget?: Map<string, number>): CategoryRecap[] =>
    Array.from(new Set([...map.keys(), ...(budget?.keys() ?? [])]))
      .map((name) => {
        const amount = map.get(name) ?? 0;
        return { name, amount, pct: total ? Math.round((amount / total) * 100) : 0, budget: budget?.get(name) ?? 0 };
      })
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

  return {
    month,
    totalIncome,
    totalExpense,
    trend,
    days,
    rows: rows.sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)),
    incomeCategories: recap(incomeCat, totalIncome),
    expenseCategories: recap(expenseCat, totalExpense, budgets),
    wallets: Array.from(perWallet.values()),
  };
}

export function budgetNote(amount: number, budget: number, money: (n: number) => string): string {
  if (!budget) return "Belum ada anggaran";
  if (amount > budget) return `Lewat ${money(amount - budget)}`;
  return amount === budget ? "Pas anggaran" : `Sisa ${money(budget - amount)}`;
}

/** Tingkat kepekatan 0–5 terhadap nilai harian tertinggi; 0 berarti tanpa transaksi. */
export function heatLevel(value: number, max: number): number {
  return value > 0 && max > 0 ? Math.min(5, Math.ceil((value / max) * 5)) : 0;
}
