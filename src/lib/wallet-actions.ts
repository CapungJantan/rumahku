import { supabase } from "@/integrations/supabase/client";

/** RLS remains authoritative; require a returned row to avoid reporting denied deletes as successful. */
export async function deleteWallet(walletId: string, familyId: string) {
  const { data, error } = await supabase.from("wallets").delete()
    .eq("id", walletId).eq("family_id", familyId).select("id");
  if (error) throw new Error(error.message);
  if (data?.length !== 1 || data[0]?.id !== walletId) {
    throw new Error("Dompet tidak ditemukan atau kamu tidak punya izin untuk menghapusnya.");
  }
}