export type TxLite = { type: string; amount: number; fee: number; wallet_id: string; to_wallet_id: string | null; date: string; category_id: string | null };
export type WalletLite = { id: string; initial_balance: number };

/** Balance = initial + income − expense − transfers out − admin fee + transfers in. */
export function walletBalance(w: WalletLite, txs: TxLite[]): number {
  let b = Number(w.initial_balance);
  for (const t of txs) {
    const a = Number(t.amount), f = Number(t.fee);
    if (t.wallet_id === w.id) {
      if (t.type === "income") b += a;
      else if (t.type === "expense") b -= a;
      else if (t.type === "transfer") b -= a + f;
    }
    if (t.type === "transfer" && t.to_wallet_id === w.id) b += a;
  }
  return b;
}

/** Budget period runs from the 21st of the previous month to the 20th of this one. */
export function budgetPeriod(ref: Date): { start: Date; end: Date } {
  const y = ref.getFullYear(), m = ref.getMonth();
  const inNext = ref.getDate() > 20;
  const end = new Date(y, inNext ? m + 1 : m, 20);
  const start = new Date(end.getFullYear(), end.getMonth() - 1, 21);
  return { start, end };
}

export type BudgetStatus = { spent: number; budget: number; over: boolean; remaining: number; overPct: number; pct: number };
export function budgetStatus(spent: number, budget: number): BudgetStatus {
  const over = budget > 0 && spent > budget;
  return {
    spent, budget, over,
    remaining: Math.max(0, budget - spent),
    overPct: over ? Math.round(((spent - budget) / budget) * 100) : 0,
    pct: budget > 0 ? Math.min(100, (spent / budget) * 100) : 0,
  };
}

export function goalPct(saved: number, target: number): number {
  return target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
}
