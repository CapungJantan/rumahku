import type { Tx } from "./data";
import { TRANSACTION_PAGE_SIZE } from "./performance";

type Overview = {
  walletBalances: Array<{ id: string; balance: number }>;
  transactions: Tx[];
  incomeMonth: number;
  expenseMonth: number;
};

/** Apply a not-yet-saved transaction to cached finance data so the screen updates instantly. */
export function applyOptimisticTx<T extends Overview>(data: T, tx: Tx, month: string): T {
  const a = Number(tx.amount);
  const f = Number(tx.fee);
  const walletBalances = data.walletBalances.map((w) => {
    let b = w.balance;
    if (w.id === tx.wallet_id) {
      if (tx.type === "income") b += a;
      else if (tx.type === "expense") b -= a;
      else if (tx.type === "transfer") b -= a + f;
    }
    if (tx.type === "transfer" && tx.to_wallet_id === w.id) b += a;
    return { ...w, balance: b };
  });
  const sameMonth = tx.date.slice(0, 7) === month;
  return {
    ...data,
    walletBalances,
    incomeMonth: data.incomeMonth + (sameMonth && tx.type === "income" ? a : 0),
    expenseMonth: data.expenseMonth + (sameMonth ? (tx.type === "expense" ? a : tx.type === "transfer" ? f : 0) : 0),
    transactions: [tx, ...data.transactions]
      .sort((x, y) => y.date.localeCompare(x.date) || y.created_at.localeCompare(x.created_at))
      .slice(0, TRANSACTION_PAGE_SIZE),
  };
}
