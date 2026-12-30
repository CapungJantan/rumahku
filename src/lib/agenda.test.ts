import { describe, expect, it } from "vitest";
import { buildAgenda } from "./agenda";
import type { EventRow, Task } from "./data";

const event: EventRow = {
  id: "event",
  created_by: null,
  done: false,
  end_at: new Date(2026, 11, 29, 16).toISOString(),
  family_id: "f",
  kind: "Acara",
  member_id: null,
  note: "",
  start_at: new Date(2026, 11, 29, 15).toISOString(),
  title: "Kontrol",
};
const task: Task = {
  id: "task",
  assignee_id: null,
  created_at: "",
  done_at: null,
  due_date: "2026-12-29",
  family_id: "f",
  repeat: "",
  status: "pending",
  title: "Sapu",
  xp: 10,
};

describe("buildAgenda", () => {
  it("mengelompokkan per tanggal, acara sebelum tugas", () => {
    const days = buildAgenda(
      [event],
      [task, { ...task, id: "besok", due_date: "2026-12-30" }],
      "2026-12-29",
      5,
    );
    expect(days.map((d) => [d.date, d.items.map((i) => i.id)])).toEqual([
      ["2026-12-29", ["event", "task"]],
      ["2026-12-30", ["besok"]],
    ]);
  });

  it("tetap menampilkan yang selesai dengan label", () => {
    const tasks = [
      { ...task, status: "done" },
      { ...task, id: "lewati", status: "skipped" },
    ];
    const [day] = buildAgenda([{ ...event, done: true }], tasks, "2026-12-29", 5);
    expect(day?.items.map((i) => [i.id, i.closed])).toEqual([
      ["event", "Selesai"],
      ["task", "Selesai"],
      ["lewati", "Dilewati"],
    ]);
  });

  it("membuang yang di luar 7 hari", () => {
    const tasks = [
      { ...task, due_date: "2026-12-28" },
      { ...task, due_date: "2027-01-05" },
    ];
    expect(buildAgenda([], tasks, "2026-12-29", 5)).toEqual([]);
  });
});
