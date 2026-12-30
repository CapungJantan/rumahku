import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tx } from "./data";
import { z } from "zod";
import { appQueryPolicy } from "./performance";

const homeMode = z.enum(["dashboard", "calendar", "family", "goals"]);
type HomeMode = z.infer<typeof homeMode>;

export const getHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ mode: homeMode }))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { data: me, error } = await supabase.from("family_members").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    if (!me) return null;
    const id = me.family_id;
    const dashboard = data.mode === "dashboard";
    // Execute at most six outbound reads at once in the hosted runtime.
    const first = await Promise.all([
      supabase.from("families").select("*").eq("id", id).single(),
      supabase.from("family_members").select("*").eq("family_id", id),
      dashboard ? supabase.from("wallets").select("*").eq("family_id", id).order("sort") : Promise.resolve({ data: [], error: null }),
      dashboard || data.mode === "goals" ? supabase.from("goals").select("*").eq("family_id", id) : Promise.resolve({ data: [], error: null }),
      dashboard || data.mode === "calendar" ? supabase.from("bills").select("*").eq("family_id", id) : Promise.resolve({ data: [], error: null }),
      data.mode !== "goals" ? supabase.from("tasks").select("*").eq("family_id", id) : Promise.resolve({ data: [], error: null }),
    ]);
    const second = await Promise.all([
      dashboard || data.mode === "calendar" ? supabase.from("events").select("*").eq("family_id", id).order("start_at") : Promise.resolve({ data: [], error: null }),
      dashboard || data.mode === "family" ? supabase.from("requests").select("*").eq("family_id", id).eq("status", "pending") : Promise.resolve({ data: [], error: null }),
      dashboard ? supabase.from("categories").select("*").eq("family_id", id).order("name") : Promise.resolve({ data: [], error: null }),
    ]);
    const results = [...first, ...second];
    for (const result of results) if (result.error) throw result.error;
    const [family, members, wallets, goals, bills, tasks] = first;
    const [events, requests, categories] = second;
    // Read all ledger pages: truncating transactions silently corrupts balances.
    const transactions: Tx[] = [];
    for (let offset = 0; dashboard; offset += 1000) {
      const page = await supabase.from("transactions").select("*").eq("family_id", id).order("id").range(offset, offset + 999);
      if (page.error) throw page.error;
      transactions.push(...page.data);
      if (page.data.length < 1000) break;
    }
    if (!family.data) throw new Error("Keluarga tidak ditemukan.");
    return { me, family: family.data, members: members.data ?? [], wallets: wallets.data ?? [], goals: goals.data ?? [], bills: bills.data ?? [], tasks: tasks.data ?? [], events: events.data ?? [], requests: requests.data ?? [], categories: categories.data ?? [], transactions };
  });

export const homeQuery = (mode: HomeMode = "dashboard") => queryOptions({
  ...appQueryPolicy,
  queryKey: ["beranda", mode],
  queryFn: () => getHome({ data: { mode } }),
});

// Data ringan untuk kerangka aplikasi (header, menu) dan Pengaturan: tanpa dompet maupun transaksi.
export const getShell = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: me, error } = await supabase.from("family_members").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    if (!me) return null;
    const family = await supabase.from("families").select("*").eq("id", me.family_id).single();
    if (family.error) throw family.error;
    return { me, family: family.data };
  });

// Kunci berawalan "beranda" agar ikut disegarkan dan disimpan seperti data Beranda.
export const shellQuery = () => queryOptions({
  ...appQueryPolicy,
  queryKey: ["beranda", "shell"],
  queryFn: () => getShell(),
});
