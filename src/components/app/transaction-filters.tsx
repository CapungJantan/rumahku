import { PERIODS, type Period } from "@/lib/transaction-period";
import { Select, TextInput } from "./ui";
import type { Category } from "@/lib/data";

export function TransactionFilters({ period, setPeriod, type, setType, category, setCategory, categories, start, end, setStart, setEnd }: {
  period: Period; setPeriod: (p: Period) => void;
  type: string; setType: (v: "all" | "income" | "expense" | "transfer") => void;
  category: string; setCategory: (v: string) => void; categories: Category[];
  start: string; end: string; setStart: (v: string) => void; setEnd: (v: string) => void;
}) {
  return <div className="space-y-2">
    <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
      <Select aria-label="Periode transaksi" className="h-10 w-auto shrink-0 text-sm pl-3 pr-8" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
        {PERIODS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </Select>
      <Select aria-label="Tipe transaksi" className="h-10 w-auto shrink-0 text-sm pl-3 pr-8" value={type} onChange={(e) => setType(e.target.value as "all" | "income" | "expense" | "transfer")}>
        <option value="all">Semua Tipe</option><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option><option value="transfer">Transfer</option>
      </Select>
      <Select aria-label="Kategori transaksi" className="h-10 w-auto max-w-48 shrink-0 text-sm pl-3 pr-8" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Semua Kategori</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </div>
    {period === "custom" && <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0 text-xs text-muted">Dari<TextInput aria-label="Tanggal awal" type="date" value={start} max={end || undefined} onChange={(e) => setStart(e.target.value)} className="block appearance-none min-w-0 px-3 text-left" /></label>
      <label className="min-w-0 text-xs text-muted">Sampai<TextInput aria-label="Tanggal akhir" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} className="block appearance-none min-w-0 px-3 text-left" /></label>
    </div>}
  </div>;
}
