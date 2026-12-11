import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { getTransactionHistory } from "@/lib/finance.functions";
import { collectHistory, type HistoryFilter } from "@/lib/transaction-period";
import type { Category, Wallet } from "@/lib/data";
import { Btn } from "./ui";
import { deliverTransactionFile } from "@/lib/transaction-export";

export function TransactionExport({ filters, wallets, categories, period, disabled }: {
  filters: HistoryFilter; wallets: Wallet[]; categories: Category[]; period: string; disabled: boolean;
}) {
  const read = useServerFn(getTransactionHistory);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<{ blob: Blob; name: string; key: string } | null>(null);
  const key = JSON.stringify(filters);
  async function prepare(format: "pdf" | "xlsx") {
    if (busy) return; setBusy(true); setReady(null);
    try {
      const rows = await collectHistory((page) => read({ data: { ...filters, page } }));
      if (!rows.length) { toast.error("Tidak ada transaksi untuk diekspor."); return; }
      const { makeTransactionFile } = await import("@/lib/transaction-export");
      const blob = await makeTransactionFile(format, rows, wallets, categories, period);
      setReady({ blob, name: `Rumahku-transaksi.${format}`, key });
    } catch { toast.error("Ekspor gagal. Silakan coba lagi."); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2 py-1">
    <Btn variant="secondary" className="h-9 px-3 text-xs" disabled={busy || disabled} onClick={() => void prepare("pdf")}><FileText size={15} />PDF</Btn>
    <Btn variant="secondary" className="h-9 px-3 text-xs" disabled={busy || disabled} onClick={() => void prepare("xlsx")}><FileSpreadsheet size={15} />Excel</Btn>
    {busy && <span className="text-xs text-muted" role="status">Menyiapkan berkas…</span>}
    {ready && ready.key === key && !disabled && <Btn className="h-9 px-3 text-xs" onClick={() => { void deliverTransactionFile(ready.blob, ready.name); }}><Download size={15} />Unduh {ready.name.endsWith("pdf") ? "PDF" : "Excel"}</Btn>}
  </div>;
}
