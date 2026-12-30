import type { Category, Tx, Wallet } from "./data";
import { budgetStatus, walletBalance } from "./finance";
import { TRANSACTION_PAGE_SIZE } from "./performance";

/** Calculate from the complete ledger; only the preview is truncated for transport. */
export function financeOverview(wallets: Wallet[], categories: Category[], ledger: Tx[], month: string) {
  const walletBalances = wallets.map((w) => ({ ...w, balance: walletBalance(w, ledger) }));
  const spentByCat = new Map<string, number>();
  // Pengeluaran per kategori per tanggal, untuk jatah harian.
  const spentByDay = new Map<string, Record<string, number>>();
  let incomeMonth = 0;
  let expenseMonth = 0;
  const [year = 0, monthNumber = 1] = month.split("-").map(Number);
  const labels = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(year, monthNumber - 6 + i, 1);
    return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`, label: labels[date.getMonth()] ?? "", inc: 0, exp: 0 };
  });
  for (const t of ledger) {
    const ym = t.date.slice(0, 7);
    const amount = Number(t.amount);
    if (ym === month) {
      if (t.type === "income") incomeMonth += amount;
      if (t.type === "expense") {
        expenseMonth += amount;
        if (t.category_id) {
          spentByCat.set(t.category_id, (spentByCat.get(t.category_id) ?? 0) + amount);
          const days = spentByDay.get(t.category_id) ?? {};
          days[t.date.slice(0, 10)] = (days[t.date.slice(0, 10)] ?? 0) + amount;
          spentByDay.set(t.category_id, days);
        }
      }
      if (t.type === "transfer") expenseMonth += Number(t.fee);
    }
    const bar = months.find((m) => m.key === ym);
    if (bar && t.type === "income") bar.inc += amount;
    if (bar && t.type === "expense") bar.exp += amount;
  }
  return {
    walletBalances, incomeMonth, expenseMonth,
    categoryBudgets: categories.map((c) => {
      const spent = spentByCat.get(c.id) ?? 0;
      const budget = Number(c.budget);
      return { ...c, spent, budget, spentByDay: spentByDay.get(c.id) ?? {}, status: budgetStatus(spent, budget) };
    }),
    monthlyChart: { months, maxVal: Math.max(1, ...months.map((m) => Math.max(m.inc, m.exp))) },
    transactions: [...ledger].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)).slice(0, TRANSACTION_PAGE_SIZE),
  };
}