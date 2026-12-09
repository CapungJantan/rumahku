import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { appQueryPolicy } from "./performance";

describe("on-demand data lifetime", () => {
  it("does not download again every minute while the page remains open", async () => {
    vi.useFakeTimers();
    const client = new QueryClient({ defaultOptions: { queries: appQueryPolicy } });
    const fetch = vi.fn(async () => 42);
    const observer = new QueryObserver(client, { queryKey: ["ledger"], queryFn: fetch });
    const unsubscribe = observer.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    unsubscribe();
    client.clear();
    vi.useRealTimers();
  });
  it("refreshes immediately after a successful write invalidates the page", async () => {
    const client = new QueryClient({ defaultOptions: { queries: appQueryPolicy } });
    const fetch = vi.fn(async () => 42);
    const observer = new QueryObserver(client, { queryKey: ["keuangan", "month"], queryFn: fetch });
    const unsubscribe = observer.subscribe(() => {});
    await client.ensureQueryData({ queryKey: ["keuangan", "month"], queryFn: fetch });
    await client.invalidateQueries({ queryKey: ["keuangan"] });
    expect(fetch).toHaveBeenCalledTimes(2);
    unsubscribe();
    client.clear();
  });
  it("releases inactive data after thirty minutes", async () => {
    vi.useFakeTimers();
    const client = new QueryClient({ defaultOptions: { queries: appQueryPolicy } });
    await client.fetchQuery({ queryKey: ["old-ledger"], queryFn: async () => [1, 2, 3] });
    await vi.advanceTimersByTimeAsync(30 * 60_000 + 1);
    expect(client.getQueryData(["old-ledger"])).toBeUndefined();
    client.clear();
    vi.useRealTimers();
  });
});