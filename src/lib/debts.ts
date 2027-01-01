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

/**
 * Tanggal tempo berikutnya. Cicilan berulang tiap bulan pada tanggal yang sama,
 * jadi tempo bulan lalu digeser ke bulan berjalan (dipotong ke akhir bulan).
 */
export function nextDue(d: Pick<Debt, "due_date" | "installment">, today: string): string | null {
  if (!d.due_date) return null;
  const month = today.slice(0, 7);
  if (Number(d.installment) <= 0 || d.due_date.slice(0, 7) >= month) return d.due_date;
  const [y = 0, m = 0] = month.split("-").map(Number);
  const day = Math.min(Number(d.due_date.slice(8, 10)), new Date(y, m, 0).getDate());
  return `${month}-${String(day).padStart(2, "0")}`;
}
