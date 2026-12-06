import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tx } from "./data";

export const getFinance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: me, error } = await supabase
      .from("family_members")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    if (!me) return null;
    const id = me.family_id;

    const [walletsRes, categoriesRes, billsRes] = await Promise.all([
      supabase.from("wallets").select("*").eq("family_id", id).order("sort"),
      supabase.from("categories").select("*").eq("family_id", id).order("name"),
      supabase.from("bills").select("*").eq("family_id", id).order("due_date"),
    ]);

    if (walletsRes.error) throw walletsRes.error;
    if (categoriesRes.error) throw categoriesRes.error;
    if (billsRes.error) throw billsRes.error;

    // Membaca seluruh buku besar transaksi untuk integritas saldo
    const transactions: Tx[] = [];
    for (let offset = 0; ; offset += 1000) {
      const page = await supabase
        .from("transactions")
        .select("*")
        .eq("family_id", id)
        .order("date", { ascending: false })
        .range(offset, offset + 999);
      if (page.error) throw page.error;
      transactions.push(...page.data);
      if (page.data.length < 1000) break;
    }

    return {
      me,
      wallets: walletsRes.data ?? [],
      categories: categoriesRes.data ?? [],
      bills: billsRes.data ?? [],
      transactions,
    };
  });

export const financeQuery = () =>
  queryOptions({
    queryKey: ["keuangan"],
    queryFn: () => getFinance(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
