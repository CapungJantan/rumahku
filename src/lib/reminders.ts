import type { Bill, EventRow, Member, RequestRow, Task } from "./data";
import { categoryOf, type CategoryKey } from "./category-icon";
import { parseDate, toISODate } from "./format";

export type Urgency = "late" | "today" | "soon" | "wait";

export type Reminder = {
  id: string;
  title: string;
  when: string;
  /** Ditampilkan bila tidak ada nominal. */
  label: string;
  level: Urgency;
  icon: CategoryKey;
  amount: number | null;
  to: "/keuangan" | "/keluarga" | "/kalender";
};

const ORDER: Record<Urgency, number> = { late: 0, today: 1, soon: 2, wait: 3 };

const daysBetween = (from: string, to: string) =>
  Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000);

function due(date: string, today: string): { level: Urgency; when: string } {
  const days = daysBetween(today, date);
  if (days < 0) return { level: "late", when: `Terlewat ${-days} hari` };
  if (days === 0) return { level: "today", when: "Hari ini" };
  return { level: "soon", when: days === 1 ? "Besok" : `${days} hari lagi` };
}

/** Urutan: terlewat, hari ini, akan datang, lalu pengajuan yang menunggu. */
export function buildReminders(bills: Bill[], tasks: Task[], requests: RequestRow[], members: Member[], today: string, events: EventRow[] = []): Reminder[] {
  const items: (Reminder & { date: string })[] = [
    ...bills.flatMap((b) =>
      b.due_date
        ? [{
            id: b.id, title: b.name, ...due(b.due_date, today), date: b.due_date,
            icon: categoryOf(b.name, categoryOf(b.kind)), amount: b.amount, label: b.kind, to: "/keuangan" as const,
          }]
        : [],
    ),
    ...tasks.map((t) => {
      const state = due(t.due_date, today);
      const who = members.find((m) => m.id === t.assignee_id)?.name;
      return {
        id: t.id, title: t.title, ...state, label: who ? `Tugas · ${who}` : "Tugas", date: t.due_date,
        icon: "tugas" as const, amount: null, to: "/keluarga" as const,
      };
    }),
    ...events.map((e) => {
      const date = toISODate(new Date(e.start_at));
      return {
        id: e.id, title: e.title, ...due(date, today), label: "Acara", date,
        icon: categoryOf(e.title, "acara"), amount: null, to: "/kalender" as const,
      };
    }),
    ...requests.map((r) => ({
      id: r.id, title: r.title, level: "wait" as const, when: "Menunggu", label: "Pengajuan", date: "",
      icon: categoryOf(r.title, "pengajuan"), amount: r.amount, to: "/keluarga" as const,
    })),
  ];
  return items
    .sort((a, b) => ORDER[a.level] - ORDER[b.level] || a.date.localeCompare(b.date))
    .map(({ date: _date, ...item }) => item);
}
