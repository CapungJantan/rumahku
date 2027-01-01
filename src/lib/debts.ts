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

/** Geser tanggal tempo sejumlah bulan, dipotong ke akhir bulan. */
export function addMonths(date: string, months: number): string {
  const [y = 0, m = 0, d = 1] = date.split("-").map(Number);
  const last = new Date(y, m - 1 + months + 1, 0);
  const day = Math.min(d, last.getDate());
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
