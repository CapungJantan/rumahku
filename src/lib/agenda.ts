import type { EventRow, Task } from "./data";
import { parseDate, toISODate } from "./format";

export type AgendaItem = {
  id: string;
  type: "event" | "task";
  title: string;
  date: string;
  start: Date | null;
  end: Date | null;
  memberId: string | null;
  note: string;
  xp: number;
  /** Label bila sudah ditutup: "Selesai" atau "Dilewati". */
  closed: "Selesai" | "Dilewati" | null;
};

const DONE = ["done", "completed", "verified", "skipped"];

/** Acara dan tugas 7 hari ke depan, dikelompokkan per tanggal. Tugas (tanpa jam) setelah acara. */
export function buildAgenda(events: EventRow[], tasks: Task[], today: string, limit: number) {
  const last = parseDate(today);
  last.setDate(last.getDate() + 6);
  const until = toISODate(last);

  const items: AgendaItem[] = [
    ...events.map((e): AgendaItem => {
      const start = new Date(e.start_at);
      return {
        id: e.id,
        type: "event",
        title: e.title,
        date: toISODate(start),
        start,
        end: new Date(e.end_at),
        memberId: e.member_id,
        note: e.note,
        xp: 0,
        closed: e.done ? "Selesai" : null,
      };
    }),
    ...tasks.map((t): AgendaItem => ({
      id: t.id,
      type: "task",
      title: t.title,
      date: t.due_date,
      start: null,
      end: null,
      memberId: t.assignee_id,
      note: "",
      xp: t.xp,
      closed: t.status === "skipped" ? "Dilewati" : DONE.includes(t.status) ? "Selesai" : null,
    })),
  ]
    .filter((i) => i.date >= today && i.date <= until)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity),
    )
    .slice(0, limit);

  const days: { date: string; items: AgendaItem[] }[] = [];
  for (const item of items) {
    const day = days[days.length - 1];
    if (day?.date === item.date) day.items.push(item);
    else days.push({ date: item.date, items: [item] });
  }
  return days;
}
