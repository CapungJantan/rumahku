import type { Bill, EventRow, Goal, Task, Tx, Wallet } from "./data";
import { walletBalance } from "./finance";
import { cashTotal } from "./wallet";

export function homeSummary(wallets: Wallet[], transactions: Tx[], goals: Goal[], bills: Bill[], tasks: Task[], events: EventRow[], today: string) {
  const start = new Date(`${today}T00:00:00`);
  const end = new Date(start); end.setDate(end.getDate() + 7);
  const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  const balances = wallets.map((wallet) => ({ ...wallet, balance: walletBalance(wallet, transactions) }));
  const activeGoals = goals.filter((g) => g.saved < g.target);
  const totalTarget = goals.reduce((sum, g) => sum + Number(g.target), 0);
  const totalSaved = goals.reduce((sum, g) => sum + Math.min(Number(g.saved), Number(g.target)), 0);
  const monthTransactions = transactions.filter((t) => t.date.slice(0, 7) === today.slice(0, 7) && t.date <= today);
  return {
    balances, balance: cashTotal(balances),
    activeGoals: activeGoals.sort((a, b) => (b.saved / (b.target || 1)) - (a.saved / (a.target || 1))),
    completedGoals: goals.length - activeGoals.length,
    goalProgress: totalTarget ? Math.round(totalSaved / totalTarget * 100) : 0,
    dueBills: bills.filter((b) => !b.paid && b.due_date && b.due_date >= today && b.due_date < endDate),
    overdueBills: bills.filter((b) => !b.paid && b.due_date && b.due_date < today),
    dueTasks: tasks.filter((t) => !["done", "completed", "verified", "skipped"].includes(t.status) && t.due_date <= today),
    upcomingEvents: events.filter((e) => !e.done && e.start_at >= start.toISOString() && e.start_at < end.toISOString()),
    income: monthTransactions.filter((t) => t.type === "income").reduce((sum, t) => sum + Number(t.amount), 0),
    expense: monthTransactions.reduce((sum, t) => sum + (t.type === "expense" ? Number(t.amount) : t.type === "transfer" ? Number(t.fee) : 0), 0),
    recent: [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)).slice(0, 5),
  };
}