import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, BanknoteArrowDown, BanknoteArrowUp, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, transactionHistoryQuery } from "@/lib/finance.functions";
import { TransactionSpotlight } from "@/components/app/transaction-spotlight";
import { TransactionFilters } from "@/components/app/transaction-filters";
import { TransactionExport } from "@/components/app/transaction-export";
import { PERIODS, type Period } from "@/lib/transaction-period";
import type { Tx } from "@/lib/data";
import { rp, parseAmount, fmtAmountInput } from "@/lib/format";
import { Btn, Card, Field, Screen, Select, Sheet, TextInput } from "@/components/app/ui";
import { Money } from "@/components/app/money";

function groupTransactionsByDate<T extends { date: string }>(rows: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.date, [...(groups.get(row.date) ?? []), row]);
  return [...groups.entries()];
}
function dayLabel(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
}

const DATE_INPUT_CLASS =
  "block min-w-0 appearance-none text-left leading-normal [font-family:inherit] [&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0 [&::-webkit-datetime-edit]:leading-normal [&::-webkit-datetime-edit-fields-wrapper]:p-0";

export const Route = createFileRoute("/_authenticated/transaksi")({
  head: () => ({
    meta: [
      { title: "Riwayat Transaksi · Ruma" },
      { name: "description", content: "Semua catatan pemasukan, pengeluaran, dan transfer keluarga." },
    ],
  }),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(financeQuery()); },
  component: TransaksiPage,
});

function TransaksiPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(financeQuery());

  // Filter
  const period: Period = "all";
  const [filterTxType, setFilterTxType] = useState<"all" | "expense" | "income" | "transfer">("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterWalletId, setFilterWalletId] = useState("");
  const [searchTx, setSearchTx] = useState("");
  const range = { startDate, endDate };
  const invalidRange = Boolean(startDate && endDate && startDate > endDate);

  const [historyPage, setHistoryPage] = useState(0);
  const [historySearch, setHistorySearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => { setHistorySearch(searchTx); setHistoryPage(0); }, 350);
    return () => clearTimeout(timer);
  }, [searchTx]);

  const historyFilters = { page: historyPage, type: filterTxType, ...range, categoryId: filterCategory, walletId: filterWalletId, search: historySearch };
  const history = useQuery({ ...transactionHistoryQuery(historyFilters), enabled: Boolean(data) && !invalidRange });
  const rows = invalidRange ? [] : history.data?.rows ?? [];

  // Ubah & hapus transaksi
  const [editingTx, setEditingTx] = useState<Tx | null>(null);
  const [deletingTx, setDeletingTx] = useState<Tx | null>(null);
  const [editTxType, setEditTxType] = useState<"income" | "expense" | "transfer">("expense");
  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxFee, setEditTxFee] = useState("0");
  const [editTxDate, setEditTxDate] = useState("");
  const [editTxWalletId, setEditTxWalletId] = useState("");
  const [editTxToWalletId, setEditTxToWalletId] = useState("");
  const [editTxCategoryId, setEditTxCategoryId] = useState("");
  const [editTxNote, setEditTxNote] = useState("");
  const [savingTx, setSavingTx] = useState(false);
  const [deletingTxBusy, setDeletingTxBusy] = useState(false);

  const header = (
    <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
      <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
      <div className="flex-1 min-w-0">
        <h1 className="text-[18px] font-semibold text-ink leading-tight">Riwayat Transaksi</h1>
        <p className="text-[12px] text-muted truncate">Semua pemasukan, pengeluaran, dan transfer</p>
      </div>
    </div>
  );

  if (!data) {
    return (
      <div className="mx-auto">
        <Screen className="space-y-4">
          {header}
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">Buat atau gabung keluarga dulu di Beranda.</Card>
        </Screen>
      </div>
    );
  }

  const { wallets, categories, me } = data;
  const isParent = me.role === "parent";

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["keuangan"] }),
      qc.invalidateQueries({ queryKey: ["beranda"] }),
    ]);
  }

  function openEdit(t: Tx) {
    setDeletingTx(null);
    setEditingTx(t);
    setEditTxType(t.type as "income" | "expense" | "transfer");
    setEditTxAmount(fmtAmountInput(String(t.amount)));
    setEditTxDate(t.date.slice(0, 10));
    setEditTxWalletId(t.wallet_id);
    setEditTxToWalletId(t.to_wallet_id ?? "");
    setEditTxFee(fmtAmountInput(String(t.fee || 0)));
    setEditTxCategoryId(t.category_id ?? "");
    setEditTxNote(t.note ?? "");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTx || savingTx) return;
    const amount = parseAmount(editTxAmount);
    if (!Number.isFinite(amount) || amount <= 0) { toast.error("Nominal transaksi harus lebih dari 0."); return; }
    if (!editTxDate || !editTxWalletId) { toast.error("Tanggal dan dompet wajib diisi."); return; }
    if (editTxType === "transfer") {
      if (!editTxToWalletId) { toast.error("Dompet tujuan wajib dipilih."); return; }
      if (editTxWalletId === editTxToWalletId) { toast.error("Dompet asal dan tujuan harus berbeda."); return; }
    }
    setSavingTx(true);
    try {
      const { error: delError } = await supabase
        .from("transactions").delete().eq("id", editingTx.id).eq("family_id", me.family_id);
      if (delError) throw delError;
      const { error: insError } = await supabase.from("transactions").insert({
        id: editingTx.id,
        family_id: me.family_id,
        member_id: editingTx.member_id,
        type: editTxType,
        amount,
        fee: editTxType === "transfer" ? (parseAmount(editTxFee) || 0) : 0,
        date: editTxDate,
        wallet_id: editTxWalletId,
        to_wallet_id: editTxType === "transfer" ? editTxToWalletId : null,
        category_id: editTxType === "transfer" ? null : (editTxCategoryId || null),
        note: editTxNote.trim(),
        created_at: editingTx.created_at,
      });
      if (insError) throw insError;
      await refresh();
      setEditingTx(null);
      toast.success("Transaksi berhasil diperbarui!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui transaksi.");
    } finally {
      setSavingTx(false);
    }
  }

  async function handleDelete() {
    if (!deletingTx || deletingTxBusy) return;
    setDeletingTxBusy(true);
    try {
      const { data: deleted, error } = await supabase
        .from("transactions").delete()
        .eq("id", deletingTx.id).eq("family_id", me.family_id)
        .select("id").maybeSingle();
      if (error) throw error;
      if (!deleted) throw new Error("Transaksi tidak ditemukan atau tidak memiliki izin untuk dihapus.");
      await refresh();
      setDeletingTx(null);
      toast.success("Transaksi berhasil dihapus!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus transaksi.");
    } finally {
      setDeletingTxBusy(false);
    }
  }

  const typeLabel = filterTxType === "all" ? "Semua Tipe" : filterTxType === "income" ? "Pemasukan" : filterTxType === "expense" ? "Pengeluaran" : "Transfer";
  const exportPeriod = `${PERIODS.find(([id]) => id === period)?.[1] ?? "Semua Periode"}${range.startDate ? ` · ${range.startDate} – ${range.endDate}` : ""} · ${typeLabel} · ${categories.find((c) => c.id === filterCategory)?.name ?? "Semua Kategori"}${historySearch ? ` · Cari: ${historySearch}` : ""}`;

    return (
    <div className="mx-auto">
      <Screen className="space-y-3">
        {/* Header Freeze: Judul dan Tombol Filter Rapat & Menetap Bersama */}
        <div className="sticky top-16 z-20 -mx-5 px-5 pt-2 pb-2.5 bg-bg space-y-2 border-b border-line/40">
          <div className="flex items-center gap-3">
            <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink">
              <ArrowLeft size={18} />
            </Link>
            <div className="flex-1 min-w-0">
              <h1 className="text-[18px] font-semibold text-ink leading-tight">Riwayat Transaksi</h1>
              <p className="text-[12px] text-muted truncate">Semua pemasukan, pengeluaran, dan transfer</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <TransactionFilters
              wallets={wallets}
              walletId={filterWalletId}
              setWalletId={(v) => { setFilterWalletId(v); setHistoryPage(0); }}
              type={filterTxType}
              setType={(v) => { setFilterTxType(v); setHistoryPage(0); }}
              category={filterCategory}
              setCategory={(v) => { setFilterCategory(v); setHistoryPage(0); }}
              categories={categories}
              start={startDate}
              end={endDate}
              setStart={(v) => { setStartDate(v); setHistoryPage(0); }}
              setEnd={(v) => { setEndDate(v); setHistoryPage(0); }}
            />
            <TransactionExport
              key={JSON.stringify(historyFilters)}
              filters={historyFilters}
              wallets={wallets}
              categories={categories}
              period={exportPeriod}
              disabled={invalidRange || searchTx !== historySearch}
            />
          </div>
        </div>

        {invalidRange && <p role="alert" className="text-xs text-terra">Pilih tanggal awal dan akhir yang valid.</p>}

        <div className="space-y-2.5">
          {groupTransactionsByDate(rows).map(([day, items]) => (
            <div key={day} className="rounded-[20px] border border-line bg-surface overflow-hidden">
              <div className="px-3.5 py-2 text-[12px] font-semibold text-muted bg-sand/50 border-b border-line/60">{dayLabel(day)}</div>
              <div className="divide-y divide-line/60">
                {items.map((t) => {
                  const w = wallets.find((item) => item.id === t.wallet_id);
                  const cat = categories.find((c) => c.id === t.category_id);
                  const isIncome = t.type === "income";
                  const isTransfer = t.type === "transfer";
                  return (
                    <TransactionSpotlight
                      key={t.id}
                      label={`Pilih transaksi ${t.note || cat?.name || t.type}`}
                      onEdit={isParent ? () => openEdit(t) : undefined}
                      onDelete={isParent ? () => { setEditingTx(null); setDeletingTx(t); } : undefined}
                      className={`p-3 flex items-center justify-between gap-2 ${isIncome ? "bg-sage/10" : isTransfer ? "bg-sand/40" : "bg-terra/[0.07]"}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${isIncome ? "bg-sage/15 text-sage" : isTransfer ? "bg-sand/70 text-ink" : "bg-terra/15 text-terra"}`}>
                          {isIncome ? <BanknoteArrowDown size={16} aria-hidden="true" /> : isTransfer ? <Repeat2 size={16} aria-hidden="true" /> : <BanknoteArrowUp size={16} aria-hidden="true" />}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-ink truncate">{t.note || cat?.name || (isTransfer ? "Transfer Saldo" : "Transaksi")}</div>
                          <div className="text-[11px] text-muted flex items-center gap-1.5 truncate">
                            <span className="truncate">{w?.name || "Dompet"}</span>
                            {cat && (<><span>•</span><span className="truncate">{cat.name}</span></>)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className={`text-[13px] font-semibold ${isIncome ? "text-sage" : "text-ink"}`}><Money sign={isIncome ? "+" : "−"} value={t.amount} /></div>
                        {isTransfer && t.fee ? <div className="text-[10px] text-muted">Biaya: <Money value={t.fee} /></div> : null}
                      </div>
                    </TransactionSpotlight>
                  );
                })}
              </div>
            </div>
          ))}

          {history.isFetching && <p className="text-muted text-sm" role="status">Memuat transaksi…</p>}
          {history.isError && (
            <div role="alert" className="text-terra text-sm">
              Riwayat belum tersedia. <Btn variant="ghost" onClick={() => history.refetch()}>Coba lagi</Btn>
            </div>
          )}
          {!history.isFetching && !history.isError && rows.length === 0 && (
            <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">Tidak ada transaksi yang cocok.</Card>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Btn variant="secondary" aria-label="Halaman transaksi sebelumnya" disabled={historyPage === 0 || history.isFetching} onClick={() => setHistoryPage((p) => p - 1)}>‹</Btn>
          <span className="text-muted text-[12px]">Halaman {historyPage + 1}</span>
          <Btn variant="secondary" aria-label="Halaman transaksi berikutnya" disabled={!history.data?.hasNext || history.isFetching} onClick={() => setHistoryPage((p) => p + 1)}>›</Btn>
        </div>
      </Screen>

      {editingTx && (
        <Sheet open onClose={() => { if (!savingTx) setEditingTx(null); }} title="Edit Transaksi" className="!pb-4 [&_h2]:!text-[20px]">
          <form
            onSubmit={handleSave}
            className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 [&>label]:min-w-0 [&_label]:space-y-1 [&_label>span]:text-[12px] [&_input]:h-10 [&_input]:rounded-lg [&_input]:px-3 [&_input]:text-base [&_select]:h-10 [&_select]:rounded-lg [&_select]:pl-3 [&_select]:pr-8 [&_select]:text-base [&_select]:truncate"
          >
            {editTxType === "transfer" ? (
              <>
                <Field label="Nominal Transfer (Rp)">
                  <TextInput required type="text" inputMode="numeric" placeholder="0" value={editTxAmount} onChange={(e) => setEditTxAmount(fmtAmountInput(e.target.value))} />
                </Field>
                <Field label="Biaya Admin (Rp)">
                  <TextInput type="text" inputMode="numeric" placeholder="0" value={editTxFee} onChange={(e) => setEditTxFee(fmtAmountInput(e.target.value))} />
                </Field>
                <Field label="Dari Dompet">
                  <Select value={editTxWalletId} onChange={(e) => setEditTxWalletId(e.target.value)}>
                    <option value="">Pilih Dompet Asal</option>
                    {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </Select>
                </Field>
                <Field label="Ke Dompet">
                  <Select value={editTxToWalletId} onChange={(e) => setEditTxToWalletId(e.target.value)}>
                    <option value="">Pilih Dompet Tujuan</option>
                    {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </Select>
                </Field>
                <div className="col-span-2 min-w-0">
                  <Field label="Tanggal">
                    <TextInput type="date" required value={editTxDate} onChange={(e) => setEditTxDate(e.target.value)} className={DATE_INPUT_CLASS} />
                  </Field>
                </div>
              </>
            ) : (
              <>
                <Field label="Nominal (Rp)">
                  <TextInput required type="text" inputMode="numeric" placeholder="0" value={editTxAmount} onChange={(e) => setEditTxAmount(fmtAmountInput(e.target.value))} />
                </Field>
                <Field label="Tanggal">
                  <TextInput type="date" required value={editTxDate} onChange={(e) => setEditTxDate(e.target.value)} className={DATE_INPUT_CLASS} />
                </Field>
                <Field label="Dompet">
                  <Select value={editTxWalletId} onChange={(e) => setEditTxWalletId(e.target.value)}>
                    <option value="">Pilih Dompet</option>
                    {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </Select>
                </Field>
                <Field label="Kategori">
                  <Select value={editTxCategoryId} onChange={(e) => setEditTxCategoryId(e.target.value)}>
                    <option value="">Tanpa Kategori</option>
                    {categories
                      .filter((c) => (editTxType === "income" ? c.kind === "income" : c.kind !== "income") || c.id === editTxCategoryId)
                      .map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
              </>
            )}

            <div className="col-span-2 min-w-0">
              <Field label="Keterangan">
                <TextInput placeholder="Keterangan transaksi..." value={editTxNote} onChange={(e) => setEditTxNote(e.target.value)} />
              </Field>
            </div>

            <div className="col-span-2 flex gap-2 pt-1">
              <Btn type="button" variant="ghost" className="h-10 flex-1 rounded-lg px-3 text-[14px]" onClick={() => setEditingTx(null)}>Batal</Btn>
              <Btn type="submit" className="h-10 flex-1 rounded-lg px-3 text-[14px]" disabled={savingTx}>{savingTx ? "Menyimpan..." : "Simpan"}</Btn>
            </div>
          </form>
        </Sheet>
      )}

      {deletingTx && (
        <Sheet open onClose={() => { if (!deletingTxBusy) setDeletingTx(null); }} title="Hapus Transaksi">
          <div className="p-3 rounded-xl border border-destructive/30 bg-destructive/5 space-y-2">
            <p className="text-[13px] font-semibold text-ink">Hapus transaksi ini?</p>
            <p className="text-[12px] text-muted leading-relaxed">Tindakan ini tidak bisa dibatalkan. Catatan dan saldo dompet terkait akan disesuaikan otomatis.</p>
            <div className="flex gap-2 pt-2">
              <Btn type="button" variant="ghost" className="flex-1" disabled={deletingTxBusy} onClick={() => setDeletingTx(null)}>Batal</Btn>
              <Btn type="button" className="flex-1" disabled={deletingTxBusy} onClick={handleDelete}>{deletingTxBusy ? "Menghapus..." : "Ya, Hapus"}</Btn>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
