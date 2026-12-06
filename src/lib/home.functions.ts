import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tx } from "./data";

export const getHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: me, error } = await supabase.from("family_members").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    if (!me) return null;
    const id = me.family_id;
    const results = await Promise.all([
      supabase.from("families").select("*").eq("id", id).single(),
      supabase.from("family_members").select("*").eq("family_id", id),
      supabase.from("wallets").select("*").eq("family_id", id).order("sort"),
      supabase.from("goals").select("*").eq("family_id", id),
      supabase.from("bills").select("*").eq("family_id", id),
      supabase.from("tasks").select("*").eq("family_id", id),
      supabase.from("events").select("*").eq("family_id", id).order("start_at"),
      supabase.from("requests").select("*").eq("family_id", id).eq("status", "pending"),
    ]);
    for (const result of results) if (result.error) throw result.error;
    const [family, members, wallets, goals, bills, tasks, events, requests] = results;
    // Read all ledger pages: truncating transactions silently corrupts balances.
    const transactions: Tx[] = [];
    for (let offset = 0; ; offset += 1000) {
      const page = await supabase.from("transactions").select("*").eq("family_id", id).order("id").range(offset, offset + 999);
      if (page.error) throw page.error;
      transactions.push(...page.data);
      if (page.data.length < 1000) break;
    }
    if (!family.data) throw new Error("Keluarga tidak ditemukan.");
    return { me, family: family.data, members: members.data ?? [], wallets: wallets.data ?? [], goals: goals.data ?? [], bills: bills.data ?? [], tasks: tasks.data ?? [], events: events.data ?? [], requests: requests.data ?? [], transactions };
  });

export const homeQuery = () => queryOptions({ queryKey: ["beranda"], queryFn: () => getHome(), staleTime: 30_000, refetchInterval: 60_000 });