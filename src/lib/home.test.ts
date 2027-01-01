import { describe, expect, it } from "vitest";
import { homeSummary } from "./home";
import type { Bill, EventRow, Goal, Task, Tx, Wallet } from "./data";

const wallet: Wallet = { id: "wallet", name: "Rekening", initial_balance: 1000000, card_type: "DEBIT", color: "terra", created_at: "2026-12-01", family_id: "family", kind: "Bank", label: "", last4: "", owner_member_id: null, sort: 0, credit_limit: null, due_day: null, statement_day: null };
const tx: Tx = { id: "tx", amount: 118000, category_id: null, created_at: "2026-12-06T08:00:00Z", date: "2026-12-06", family_id: "family", fee: 0, member_id: null, note: "Sarapan", to_wallet_id: null, type: "expense", wallet_id: "wallet" };
const bill: Bill = { id: "bill", amount: 100000, created_at: "2026-12-01", due_date: "2026-12-06", family_id: "family", kind: "Tagihan", name: "Listrik", paid: false };
const task: Task = { id: "task", assignee_id: null, created_at: "2026-12-01", done_at: null, due_date: "2026-12-06", family_id: "family", repeat: "none", status: "pending", title: "Rapikan", xp: 5 };
const goal: Goal = { id: "goal", category: "Liburan", created_at: "2026-12-01", deadline: null, family_id: "family", monthly: 0, name: "Liburan", owner_member_id: null, saved: 3800000, target: 15000000 };
const event: EventRow = { id: "event", created_by: null, done: false, end_at: "2026-12-07T10:00:00Z", family_id: "family", kind: "Acara", member_id: null, note: "", start_at: "2026-12-07T09:00:00Z", title: "Kumpul" };

describe("Beranda real-data summary", () => {
  it("computes balances from wallet opening funds and ledger, not a sample total", () => {
    expect(homeSummary([wallet], [tx], [], [], [], [], "2026-12-06").balance).toBe(882000);
  });
  it("separates transfer amounts from spending while including fees", () => {
    const summary = homeSummary([wallet], [tx, { ...tx, id: "transfer", type: "transfer", amount: 200000, fee: 2500 }], [], [], [], [], "2026-12-06");
    expect(summary.expense).toBe(120500);
  });
  it("excludes paid reminders and includes only unpaid bills due in the next seven days", () => {
    const summary = homeSummary([], [], [], [bill, { ...bill, id: "paid", paid: true }, { ...bill, id: "past", due_date: "2026-12-05" }, { ...bill, id: "later", due_date: "2026-12-13" }], [], [], "2026-12-06");
    expect(summary.dueBills.map((b) => b.id)).toEqual(["bill"]);
    expect(summary.overdueBills.map((b) => b.id)).toEqual(["past"]);
  });
  it("excludes completed tasks from due reminders", () => {
    expect(homeSummary([], [], [], [], [task, { ...task, id: "done", status: "done" }], [], "2026-12-06").dueTasks.map((t) => t.id)).toEqual(["task"]);
  });
  it("calculates savings progress and excludes completed goals from active goals", () => {
    const summary = homeSummary([], [], [goal, { ...goal, id: "done", saved: 15000000 }], [], [], [], "2026-12-06");
    expect(summary.activeGoals.map((g) => g.id)).toEqual(["goal"]);
    expect(summary.completedGoals).toBe(1);
    expect(summary.goalProgress).toBe(63);
  });
  it("shows unfinished upcoming agenda and orders recent transactions newest first", () => {
    const summary = homeSummary([], [tx, { ...tx, id: "earlier", date: "2026-12-01" }], [], [], [], [event, { ...event, id: "done", done: true }], "2026-12-06");
    expect(summary.upcomingEvents.map((e) => e.id)).toEqual(["event"]);
    expect(summary.recent.map((t) => t.id)).toEqual(["tx", "earlier"]);
  });
});