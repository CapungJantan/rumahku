import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { isSnapshotKey, restoreSnapshot } from "./snapshot";

describe("instant open snapshot", () => {
  it("saves home and finance summaries but not transaction history pages", () => {
    expect(isSnapshotKey(["beranda", "dashboard"])).toBe(true);
    expect(isSnapshotKey(["keuangan", "2026-12"])).toBe(true);
    expect(isSnapshotKey(["keuangan", "history", {}])).toBe(false);
  });
  it("shows saved numbers immediately but still refreshes them", () => {
    localStorage.setItem("rumahku:snap:u1", JSON.stringify([[["beranda", "dashboard"], { saldo: 500 }]]));
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000 } } });
    restoreSnapshot(client, "u1");
    expect(client.getQueryData(["beranda", "dashboard"])).toEqual({ saldo: 500 });
    expect(client.getQueryState(["beranda", "dashboard"])?.dataUpdatedAt).toBe(1);
  });
  it("never shows another account's snapshot", () => {
    const client = new QueryClient();
    expect(restoreSnapshot(client, "u2")).toBe(0);
  });
});
