import { describe, expect, it } from "vitest";
import { activityText, mergeEdits, unreadCount, type Activity } from "./activity";

const a = (
  id: number,
  action: Activity["action"],
  record_id = "x",
  created_at = "2026-12-29T03:00:00Z",
): Activity => ({
  id,
  action,
  record_id,
  created_at,
  actor_id: "m",
  entity: "transactions",
  tx_type: "expense",
  title: "",
  amount: 1000,
});

describe("aktivitas keluarga", () => {
  it("menggabungkan hapus + simpan ulang menjadi satu perubahan", () => {
    const out = mergeEdits([a(3, "insert"), a(2, "delete"), a(1, "insert")]);
    expect(out.map((v) => [v.id, v.action])).toEqual([
      [3, "update"],
      [1, "insert"],
    ]);
  });
  it("tidak menggabungkan catatan berbeda", () => {
    expect(mergeEdits([a(2, "insert", "y"), a(1, "delete", "x")])).toHaveLength(2);
  });
  it("menyusun kalimat dan menghitung yang belum dibaca", () => {
    expect(activityText(a(1, "insert"))).toBe("menambahkan pengeluaran");
    expect(unreadCount([a(3, "insert"), a(2, "insert")], 2)).toBe(1);
  });
});
