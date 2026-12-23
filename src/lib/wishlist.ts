import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { appQueryPolicy } from "./performance";

export type WishlistItem = Database["public"]["Tables"]["wishlist_items"]["Row"];

export const WISHLIST_KEY = ["wishlist"] as const;

export const wishlistQuery = () =>
  queryOptions({
    ...appQueryPolicy,
    queryKey: WISHLIST_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wishlist_items")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

export const isBought = (i: Pick<WishlistItem, "status">) => i.status === "bought";

/** Jumlah dan total harga, dipisah antara yang belum dan yang sudah dibeli. */
export function wishlistTotals(list: Pick<WishlistItem, "status" | "price">[]) {
  const t = { wantedCount: 0, wantedTotal: 0, boughtCount: 0, boughtTotal: 0 };
  for (const i of list) {
    const price = Math.max(0, Number(i.price) || 0);
    if (isBought(i)) { t.boughtCount += 1; t.boughtTotal += price; }
    else { t.wantedCount += 1; t.wantedTotal += price; }
  }
  return t;
}

/** Orang tua mengelola semua barang; anggota lain hanya barang miliknya. */
export function canManageWishlistItem(item: Pick<WishlistItem, "member_id">, me: { id: string; role: string }) {
  return me.role === "parent" || item.member_id === me.id;
}
