import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { appQueryPolicy } from "./performance";

export type Debt = Database["public"]["Tables"]["debts"]["Row"];

export const debtsQuery = () =>
  queryOptions({
    ...appQueryPolicy,
    queryKey: ["keuangan", "debts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("debts").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

/** Remaining balance never goes below zero. */
export const debtRemaining = (d: Pick<Debt, "total" | "paid">) => Math.max(0, Number(d.total) - Number(d.paid));

export function debtTotals(list: Pick<Debt, "direction" | "total" | "paid">[]) {
  let hutang = 0, piutang = 0;
  for (const d of list) {
    if (d.direction === "piutang") piutang += debtRemaining(d);
    else hutang += debtRemaining(d);
  }
  return { hutang, piutang };
}
