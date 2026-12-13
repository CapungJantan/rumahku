import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tx } from "./data";
import { z } from "zod";
import { financeOverview } from "./finance-overview";
import { appQueryPolicy, TRANSACTION_PAGE_SIZE } from "./performance";
import { toISODate } from "./format";
import { historySchema, type HistoryFilter } from "./transaction-period";

export const getFinance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { data: me, error } = await supabase
      .from("family_members")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    if (!me) return null;
    const id = me.family_id;

    const [walletsRes, categoriesRes, billsRes, membersRes] = await Promise.all([
      supabase.from("wallets").select("*").eq("family_id", id).order("sort"),
      supabase.from("categories").select("*").eq("family_id", id).order("name"),
      supabase.from("bills").select("*").eq("family_id", id).order("due_date"),
      supabase.from("family_members").select("id,name,role,is_pet").eq("family_id", id).order("created_at"),
    ]);
    if (membersRes.error) throw membersRes.error;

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
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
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
      members: membersRes.data ?? [],
      ...financeOverview(walletsRes.data ?? [], categoriesRes.data ?? [], transactions, data.month),
    };
  });

export const financeQuery = () =>
  queryOptions({
    ...appQueryPolicy,
    queryKey: ["keuangan", toISODate(new Date()).slice(0, 7)],
    queryFn: () => getFinance({ data: { month: toISODate(new Date()).slice(0, 7) } }),
  });

export const getTransactionHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(historySchema)
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const membership = await supabase.from("family_members").select("family_id").eq("user_id", userId).maybeSingle();
    if (membership.error) throw membership.error;
    if (!membership.data) return { rows: [], hasNext: false };
    const familyId = membership.data.family_id;
    let query = supabase.from("transactions").select("*").eq("family_id", familyId);
    if (data.type !== "all") query = query.eq("type", data.type);
    if (data.date) query = query.eq("date", data.date);
    if (data.startDate) query = query.gte("date", data.startDate);
    if (data.endDate) query = query.lte("date", data.endDate);
    if (data.walletId) query = query.or(`wallet_id.eq.${data.walletId},to_wallet_id.eq.${data.walletId}`);
    if (data.categoryId) query = query.eq("category_id", data.categoryId);
    const text = data.search.trim();
    if (text) {
      // Strip PostgREST expression delimiters; escape SQL wildcard characters.
      const term = text.replace(/[(),.\"\\]/g, " ").replace(/[%_]/g, "\\$&");
      const walletResult = await supabase.from("wallets").select("id").eq("family_id", familyId).ilike("name", `%${term}%`);
      if (walletResult.error) throw walletResult.error;
      const ids = walletResult.data.map((w) => w.id);
      query = ids.length
        ? query.or(`note.ilike.%${term}%,wallet_id.in.(${ids.join(",")})`)
        : query.ilike("note", `%${term}%`);
    }
    const start = data.page * TRANSACTION_PAGE_SIZE;
    const result = await query.order("date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + TRANSACTION_PAGE_SIZE);
    if (result.error) throw result.error;
    return { rows: result.data.slice(0, TRANSACTION_PAGE_SIZE), hasNext: result.data.length > TRANSACTION_PAGE_SIZE };
  });

export const transactionHistoryQuery = (filters: HistoryFilter) => queryOptions({
  ...appQueryPolicy,
  queryKey: ["keuangan", "history", filters],
  queryFn: () => getTransactionHistory({ data: filters }),
});
