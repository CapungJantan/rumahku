import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { cachePinHash } from "./security-auth";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k); },
    setItem: (k, v) => { map.set(k, v); },
  };
}

describe("cachePinHash", () => {
  it("copies the account PIN to a device that has none", () => {
    const storage = memoryStorage();
    expect(cachePinHash("user-1", "cloud-hash", storage)).toBe(true);
    expect(storage.getItem("rumahku_sec_pin_user-1")).toBe("cloud-hash");
  });

  it("reports no PIN when the account has none", () => {
    const storage = memoryStorage();
    expect(cachePinHash("user-1", undefined, storage)).toBe(false);
    expect(cachePinHash("user-1", null, storage)).toBe(false);
    expect(storage.length).toBe(0);
  });

  it("keeps the PIN already stored on the device", () => {
    const storage = memoryStorage();
    storage.setItem("rumahku_sec_pin_user-1", "local-hash");
    expect(cachePinHash("user-1", "cloud-hash", storage)).toBe(true);
    expect(storage.getItem("rumahku_sec_pin_user-1")).toBe("local-hash");
  });
});
