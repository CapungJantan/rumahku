import { describe, expect, it } from "vitest";
import { categoryOf } from "./category-icon";
import { buildReminders } from "./reminders";
import type { Bill, Member, RequestRow, Task } from "./data";

const bill = (id: string, name: string, due_date: string) => ({ id, name, due_date, kind: "Tagihan", amount: 1000 }) as Bill;

describe("pengingat Beranda", () => {
  it("mengurutkan terlewat, hari ini, akan datang, lalu menunggu", () => {
    const list = buildReminders(
      [bill("soon", "Internet", "2026-12-30"), bill("late", "Listrik", "2026-12-25")],
      [{ id: "task", title: "Rapikan kamar", due_date: "2026-12-27", assignee_id: "m" } as Task],
      [{ id: "req", title: "Sepatu sekolah", amount: 5 } as RequestRow],
      [{ id: "m", name: "Dika" } as Member],
      "2026-12-27",
    );
    expect(list.map((r) => [r.id, r.level])).toEqual([["late", "late"], ["task", "today"], ["soon", "soon"], ["req", "wait"]]);
    expect(list[0]?.when).toBe("Terlewat 2 hari");
    expect(list[1]?.when).toBe("Hari ini · Dika");
  });
  it("menebak ikon dari kata utuh saja", () => {
    expect(categoryOf("Air PDAM")).toBe("air");
    expect(categoryOf("Dana cair")).toBe("lainnya");
    expect(categoryOf("Liburan Bali")).toBe("liburan");
  });
});
