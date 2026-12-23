import { describe, expect, it } from "vitest";
import { canManageWishlistItem, wishlistTotals } from "./wishlist";

describe("wishlist barang", () => {
  it("memisahkan total harga yang belum dan sudah dibeli", () => {
    expect(wishlistTotals([
      { status: "wanted", price: 3_500_000 },
      { status: "wanted", price: 250_000 },
      { status: "bought", price: 1_200_000 },
    ])).toEqual({ wantedCount: 2, wantedTotal: 3_750_000, boughtCount: 1, boughtTotal: 1_200_000 });
  });

  it("orang tua mengelola semua barang, anak hanya barangnya sendiri", () => {
    expect(canManageWishlistItem({ member_id: "anak" }, { id: "ibu", role: "parent" })).toBe(true);
    expect(canManageWishlistItem({ member_id: "anak" }, { id: "anak", role: "child" })).toBe(true);
    expect(canManageWishlistItem({ member_id: "ibu" }, { id: "anak", role: "child" })).toBe(false);
  });
});
