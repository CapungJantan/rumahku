import type { QueryClient } from "@tanstack/react-query";

// Keys worth showing instantly on a cold open. History pages are excluded (large, filter-specific).
const PREFIX = "rumahku:snap:";
const MAX_BYTES = 1_500_000;

export function isSnapshotKey(key: readonly unknown[]): boolean {
  if (key[0] === "beranda") return true;
  return key[0] === "keuangan" && key[1] !== "history";
}

const storageKey = (userId: string) => PREFIX + userId;

/** Seed the cache from the last saved snapshot; entries are marked stale so they refresh in background. */
export function restoreSnapshot(client: QueryClient, userId: string, storage: Storage = localStorage): number {
  let restored = 0;
  try {
    const raw = storage.getItem(storageKey(userId));
    if (!raw) return 0;
    const entries = JSON.parse(raw) as [unknown[], unknown][];
    for (const [key, data] of entries) {
      if (!isSnapshotKey(key) || client.getQueryData(key) !== undefined) continue;
      client.setQueryData(key, data, { updatedAt: 1 });
      restored++;
    }
  } catch {
    storage.removeItem(storageKey(userId));
  }
  return restored;
}

let unsubscribe: (() => void) | null = null;
let activeUser: string | null = null;

/** Save snapshot-worthy queries whenever they succeed. One subscription per user. */
export function persistSnapshots(client: QueryClient, userId: string, storage: Storage = localStorage) {
  if (activeUser === userId && unsubscribe) return;
  unsubscribe?.();
  activeUser = userId;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    const entries = client.getQueryCache().getAll()
      .filter((q) => q.state.status === "success" && q.state.data !== undefined && isSnapshotKey(q.queryKey))
      .map((q) => [q.queryKey, q.state.data]);
    try {
      const json = JSON.stringify(entries);
      if (json.length <= MAX_BYTES) storage.setItem(storageKey(userId), json);
    } catch { /* storage full or unavailable: skip */ }
  };
  unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || !isSnapshotKey(event.query.queryKey)) return;
    clearTimeout(timer);
    timer = setTimeout(save, 500);
  });
}

export function clearSnapshots(storage: Storage = localStorage) {
  unsubscribe?.();
  unsubscribe = null;
  activeUser = null;
  for (let i = storage.length - 1; i >= 0; i--) {
    const k = storage.key(i);
    if (k?.startsWith(PREFIX)) storage.removeItem(k);
  }
}
