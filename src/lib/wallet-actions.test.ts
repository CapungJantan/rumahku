import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ result: vi.fn(), eq: vi.fn(), from: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
import { deleteWallet } from "./wallet-actions";

beforeEach(() => {
  vi.clearAllMocks();
  const chain = { eq: mocks.eq, select: mocks.result };
  mocks.from.mockReturnValue({ delete: mocks.remove });
  mocks.remove.mockReturnValue(chain);
  mocks.eq.mockReturnValue(chain);
});

describe("hapus dompet", () => {
  it("deletes only the selected wallet in the current family", async () => {
    mocks.result.mockResolvedValue({ data: [{ id: "wallet-a" }], error: null });
    await deleteWallet("wallet-a", "family-a");
    expect(mocks.from).toHaveBeenCalledWith("wallets");
    expect(mocks.eq.mock.calls).toEqual([["id", "wallet-a"], ["family_id", "family-a"]]);
  });
  it("does not report success when access is denied and no row is deleted", async () => {
    mocks.result.mockResolvedValue({ data: [], error: null });
    await expect(deleteWallet("wallet-a", "family-a")).rejects.toThrow("tidak punya izin");
  });
  it("propagates failed deletion without reporting success", async () => {
    mocks.result.mockResolvedValue({ data: null, error: { message: "Gagal menghapus" } });
    await expect(deleteWallet("wallet-a", "family-a")).rejects.toThrow("Gagal menghapus");
  });
});