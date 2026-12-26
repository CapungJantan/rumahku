import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { appQueryPolicy } from "./performance";

export type WishlistItem = {
  id: string;
  family_id: string;
  member_id: string | null;
  // Belum ada di skema database; terisi setelah kolomnya ditambahkan lewat Lovable.
  category_id?: string | null;
  transaction_id?: string | null;
  name: string;
  price: number;
  status: "wanted" | "bought";
  bought_at: string | null;
  created_at: string;
};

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
      return (data ?? []) as WishlistItem[];
    },
  });

export const isBought = (i: Pick<WishlistItem, "status">) => i.status === "bought";

/** Hitung jumlah & total harga barang yang ingin dibeli serta yang sudah dibeli */
export function wishlistTotals(list: Pick<WishlistItem, "status" | "price">[]) {
  const t = { wantedCount: 0, wantedTotal: 0, boughtCount: 0, boughtTotal: 0 };
  for (const i of list) {
    if (isBought(i)) {
      t.boughtCount += 1;
      t.boughtTotal += Math.max(0, Number(i.price) || 0);
    } else {
      t.wantedCount += 1;
      t.wantedTotal += Math.max(0, Number(i.price) || 0);
    }
  }
  return t;
}

export function canManageWishlistItem(item: Pick<WishlistItem, "member_id">, me: { id: string; role: string }) {
  return me.role === "parent" || item.member_id === me.id;
}
