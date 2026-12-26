import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tx } from "./data";
import { appQueryPolicy } from "./performance";
import { shiftMonth } from "./report";

export const getReportData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const me = await supabase.from("family_members").select("family_id").eq("user_id", userId).maybeSingle();
    if (me.error) throw me.error;
    if (!me.data) return null;
    const familyId = me.data.family_id;

    const [wallets, categories] = await Promise.all([
      supabase.from("wallets").select("*").eq("family_id", familyId).order("sort"),
      supabase.from("categories").select("*").eq("family_id", familyId).order("name"),
    ]);
    if (wallets.error) throw wallets.error;
    if (categories.error) throw categories.error;

    // Enam bulan sampai bulan terpilih (untuk grafik tren), dibaca halaman demi halaman.
    const transactions: Tx[] = [];
    for (let offset = 0; ; offset += 1000) {
      const page = await supabase
        .from("transactions")
        .select("*")
        .eq("family_id", familyId)
        .gte("date", `${shiftMonth(data.month, -5)}-01`)
        .lt("date", `${shiftMonth(data.month, 1)}-01`)
        .order("date")
        .order("id")
        .range(offset, offset + 999);
      if (page.error) throw page.error;
      transactions.push(...page.data);
      if (page.data.length < 1000) break;
    }
    return { wallets: wallets.data, categories: categories.data, transactions };
  });

// Awalan "keuangan": ikut dimuat ulang setiap kali transaksi atau anggaran berubah.
export const reportQuery = (month: string) =>
  queryOptions({
    ...appQueryPolicy,
    queryKey: ["keuangan", "laporan", month],
    queryFn: () => getReportData({ data: { month } }),
  });
