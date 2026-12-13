import { createFileRoute, Link } from "@tanstack/react-router";
import { debtsQuery, debtTotals } from "@/lib/debts";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, transactionHistoryQuery } from "@/lib/finance.functions";
import { CatatSheet, TransferSheet } from "@/components/app/finance-sheets";
import { WalletCarousel } from "@/components/app/wallet-carousel";
import { deleteWallet } from "@/lib/wallet-actions";
import { TransactionFilters } from "@/components/app/transaction-filters";
import { TransactionExport } from "@/components/app/transaction-export";
import { periodRange, PERIODS, type Period } from "@/lib/transaction-period";
import type { Wallet, Tx } from "@/lib/data";
import { fmtAmountInput, parseAmount, rp, rpShort, shortDate, toISODate } from "@/lib/format";
import {
  Btn,
  Card,
  Chip,
  Eyebrow,
  Field,
  Header,
  ProgressBar,
  Screen,
  SectionTitle,
  Sheet,
  TabBar,
  TextInput,
  Select,
} from "@/components/app/ui";

const WALLET_PALETTE = [
  { id: "terra", bg: "bg-terra", label: "Terakota" },
  { id: "ink", bg: "bg-ink", label: "Hitam Arang" },
  { id: "sage", bg: "bg-sage", label: "Hijau Sage" },
  { id: "clay", bg: "bg-clay", label: "Cokelat Clay" },
  { id: "navy", bg: "bg-[#2B4C6F]", label: "Biru Navy" },
  { id: "forest", bg: "bg-[#2D5A46]", label: "Hijau Pinus" },
  { id: "plum", bg: "bg-[#6B2D46]", label: "Merah Plum" },
  { id: "amber", bg: "bg-[#9E6229]", label: "Emas Amber" },
  { id: "teal", bg: "bg-[#206371]", label: "Samudera Teal" },
  { id: "rose", bg: "bg-[#A64B54]", label: "Mawar Rose" },
  { id: "espresso", bg: "bg-[#4A3525]", label: "Kopi Espresso" },
  { id: "steel", bg: "bg-[#3D5266]", label: "Biru Baja" },
  { id: "olive", bg: "bg-[#5B6338]", label: "Zaitun Olive" },
  { id: "mauve", bg: "bg-[#6D4968]", label: "Ungu Mauve" },
];

function groupTransactionsByDate<T extends { date: string }>(rows: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.date, [...(groups.get(row.date) ?? []), row]);
  return [...groups.entries()];
}
function dayLabel(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
}

export const Route = createFileRoute("/_authenticated/keuangan")({
  head: () => ({
    meta: [
      { title: "Keuangan · Rumahku" },
      { name: "description", content: "Ringkasan kekayaan, dompet, dan arus kas keluarga." },
      { property: "og:title", content: "Keuangan · Rumahku" },
      { property: "og:description", content: "Ringkasan kekayaan, dompet, dan arus kas keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(financeQuery()); },
  component: KeuanganPage,
});

function KeuanganPage() {
  const qc = useQueryClient();
  const { data, isFetching, refetch } = useSuspenseQuery(financeQuery());
  const [sheetMode, setSheetMode] = useState<"none" | "catat" | "transfer" | "transaksi" | "dompet" | "budget">("none");

  const [busy, setBusy] = useState(false);
  const [walletToDelete, setWalletToDelete] = useState<Wallet | null>(null);
  const [deletingWallet, setDeletingWallet] = useState(false);
  const [editingWalletColorId, setEditingWalletColorId] = useState<string | null>(null);

  // States untuk lembar Semua Transaksi (Filter tipe, tanggal, & pencarian)
  const [filterTxType, setFilterTxType] = useState<"all" | "expense" | "income" | "transfer">("all");
  const [period, setPeriod] = useState<Period>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterWalletId, setFilterWalletId] = useState("");
  const range = { startDate, endDate };
  const invalidRange = Boolean(startDate && endDate && startDate > endDate);
  const [searchTx, setSearchTx] = useState("");

  const [historyPage, setHistoryPage] = useState(0);
  const [historySearch, setHistorySearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => { setHistorySearch(searchTx); setHistoryPage(0); }, 350);
    return () => clearTimeout(timer);
  }, [searchTx]);
  const historyFilters = { page: historyPage, type: filterTxType, ...range, categoryId: filterCategory, search: historySearch };
  const history = useQuery({
    ...transactionHistoryQuery(historyFilters),
    enabled: sheetMode === "transaksi" && !invalidRange,
  });
  
  const rawRows = invalidRange ? [] : history.data?.rows ?? [];
  const filteredTransactions = filterWalletId
  ? rawRows.filter((t) => t.wallet_id === filterWalletId || t.to_wallet_id === filterWalletId)
  : rawRows;

  // States untuk lembar Tambah Dompet
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [wName, setWName] = useState("");
  const [wKind, setWKind] = useState<"bank" | "ewallet" | "cash">("bank");
  const [wLast4, setWLast4] = useState("");
  const [wColor, setWColor] = useState("terra");
  const [wOwner, setWOwner] = useState("");

  // States untuk Ubah Budget Kategori
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editBudgetAmount, setEditBudgetAmount] = useState("");

  // State Edit dan Hapus Transaksi
  const [editingTx, setEditingTx] = useState<Tx | null>(null);
  const [deletingTx, setDeletingTx] = useState<Tx | null>(null);
              
  const [editTxType, setEditTxType] = useState<"income" | "expense">("expense");
  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxDate, setEditTxDate] = useState("");
  const [editTxWalletId, setEditTxWalletId] = useState("");
  const [editTxToWalletId, setEditTxToWalletId] = useState("");
  const [editTxFee, setEditTxFee] = useState("0");
  const [editTxCategoryId, setEditTxCategoryId] = useState("");
  const [editTxNote, setEditTxNote] = useState("");
              
  const [savingTx, setSavingTx] = useState(false);
  const [deletingTxBusy, setDeletingTxBusy] = useState(false);
  
  const { data: debtList = [] } = useQuery(debtsQuery());
  const debtSum = useMemo(() => debtTotals(debtList), [debtList]);
  if (!data) return null;
  const { wallets, categories, bills, transactions, me, members, walletBalances, incomeMonth, expenseMonth, categoryBudgets, monthlyChart } = data;

  // 1. Perhitungan Saldo per Dompet & Kas Bebas
  const totalKas = useMemo(() => {
    return walletBalances.reduce((sum, w) => sum + w.balance, 0);
  }, [walletBalances]);

  // 2. Utang & Cicilan Keluarga
  const unpaidBills = useMemo(() => bills.filter((b) => !b.paid), [bills]);
  const sisaUtang = useMemo(() => {
    return unpaidBills
      .filter((b) => b.kind === "utang" || b.kind === "cicilan")
      .reduce((sum, b) => sum + Number(b.amount), 0);
  }, [unpaidBills]);

  const activeCicilan = useMemo(() => unpaidBills.filter((b) => b.kind === "cicilan"), [unpaidBills]);
  const upcomingBills = useMemo(() => {
    const today = toISODate(new Date());
    return unpaidBills.filter((b) => b.due_date && b.due_date >= today);
  }, [unpaidBills]);

  const kekayaanBersih = totalKas - sisaUtang;

  const overBudgetCategories = useMemo(() => {
    return categoryBudgets.filter((c) => c.budget > 0 && c.status.over);
  }, [categoryBudgets]);

  const totalBudgeted = useMemo(() => {
    return categoryBudgets.reduce((sum, c) => sum + c.budget, 0);
  }, [categoryBudgets]);

  const totalSpentInBudget = useMemo(() => {
    return categoryBudgets.reduce((sum, c) => sum + c.spent, 0);
  }, [categoryBudgets]);

  // Tambah Dompet Baru
  async function handleAddWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!wName.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("wallets").insert({
        family_id: me.family_id,
        name: wName.trim(),
        kind: wKind,
        color: wColor,
        owner_member_id: wOwner || null,
        label: wOwner ? `Dompet ${members.find((m) => m.id === wOwner)?.name ?? "anak"}` : "Rekening keluarga",
        last4: wLast4.trim() || "",
        sort: wallets.length,
      });
      if (error) throw error;
      toast.success("Dompet baru berhasil ditambahkan!");
      setWName("");
      setWLast4("");
      setWOwner("");
      setShowAddWallet(false);
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambahkan dompet.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteWallet() {
    if (!walletToDelete || deletingWallet) return;
    setDeletingWallet(true);
    try {
      await deleteWallet(walletToDelete.id, me.family_id);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["keuangan"] }),
        qc.invalidateQueries({ queryKey: ["beranda"] }),
      ]);
      setWalletToDelete(null);
      toast.success("Dompet berhasil dihapus.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menghapus dompet. Coba lagi.");
    } finally {
      setDeletingWallet(false);
    }
  }
  async function handleUpdateWalletColor(walletId: string, newColor: string) {
    try {
      const { error } = await supabase
        .from("wallets")
        .update({ color: newColor })
        .eq("id", walletId);
      if (error) throw error;
      toast.success("Warna dompet berhasil diubah!");
      setEditingWalletColorId(null);
      void qc.invalidateQueries({ queryKey: ["keuangan"] });
      void qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengubah warna dompet.");
    }
  }

  // Simpan Perubahan Kategori & Budget
  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!editCatId || !editCatName.trim()) return;
    setBusy(true);
    try {
      const val = parseAmount(editBudgetAmount);
      const { error } = await supabase
        .from("categories")
        .update({ 
          name: editCatName.trim(),
          budget: val 
        })
        .eq("id", editCatId);
      if (error) throw error;
      toast.success("Kategori berhasil diperbarui!");
      setEditCatId(null);
      setEditCatName("");
      setEditBudgetAmount("");
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui kategori.");
    } finally {
      setBusy(false);
    }
  }

  
// Membuka formulir edit transaksi
function openEditTransaction(t: Tx) {
  setEditingTx(t);
  setEditTxType(t.type as "income" | "expense" | "transfer");
  setEditTxAmount(fmtAmountInput(String(t.amount)));
  setEditTxDate(t.date.slice(0, 10));
  setEditTxWalletId(t.wallet_id);
  setEditTxToWalletId(t.to_wallet_id || "");
  setEditTxFee(fmtAmountInput(String(t.fee || 0)));
  setEditTxCategoryId(t.category_id ?? "");
  setEditTxNote(t.note ?? "");
}

// Menyimpan perubahan transaksi
async function handleSaveTransaction(e: React.FormEvent) {
  e.preventDefault();

  if (!editingTx || savingTx) return;

  const amount = parseAmount(editTxAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    toast.error("Nominal transaksi harus lebih dari 0.");
    return;
  }

  if (!editTxDate || !editTxWalletId) {
    toast.error("Tanggal dan dompet wajib diisi.");
    return;
  }

  const isTr = editingTx.type === "transfer";
  if (isTr) {
    if (!editTxToWalletId) {
      toast.error("Dompet tujuan transfer wajib dipilih.");
      return;
    }
    if (editTxWalletId === editTxToWalletId) {
      toast.error("Dompet asal dan tujuan harus berbeda.");
      return;
    }
  }

  setSavingTx(true);

  try {
    // 1. Hapus transaksi lama
    const { error: delError } = await supabase
      .from("transactions")
      .delete()
      .eq("id", editingTx.id)
      .eq("family_id", me.family_id);

    if (delError) throw delError;

    // 2. Simpan kembali dengan data baru
    const { error: insError } = await supabase
      .from("transactions")
      .insert({
        id: editingTx.id,
        family_id: me.family_id,
        member_id: editingTx.member_id,
        type: editingTx.type,
        amount,
        fee: isTr ? (parseAmount(editTxFee) || 0) : 0,
        date: editTxDate,
        wallet_id: editTxWalletId,
        to_wallet_id: isTr ? editTxToWalletId : null,
        category_id: isTr ? null : (editTxCategoryId || null),
        note: editTxNote.trim(),
        created_at: editingTx.created_at,
      });

    if (insError) throw insError;

    await Promise.all([
      qc.invalidateQueries({ queryKey: ["keuangan"] }),
      qc.invalidateQueries({ queryKey: ["beranda"] }),
    ]);

    setEditingTx(null);
    toast.success("Transaksi berhasil diperbarui!");
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Gagal memperbarui transaksi.");
  } finally {
    setSavingTx(false);
  }
}

// Menghapus transaksi
async function handleDeleteTransaction() {
  if (!deletingTx || deletingTxBusy) return;

  setDeletingTxBusy(true);

  try {
    const { data: deleted, error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", deletingTx.id)
      .eq("family_id", me.family_id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!deleted) throw new Error("Transaksi tidak ditemukan atau tidak memiliki izin untuk dihapus.");

    await Promise.all([
      qc.invalidateQueries({ queryKey: ["keuangan"] }),
      qc.invalidateQueries({ queryKey: ["beranda"] }),
    ]);

    setDeletingTx(null);
    toast.success("Transaksi berhasil dihapus!");
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Gagal menghapus transaksi.");
  } finally {
    setDeletingTxBusy(false);
  }
}

  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <div className="flex justify-end px-5"><Btn variant="ghost" disabled={isFetching} onClick={() => refetch()} aria-label="Perbarui keuangan">↻ Perbarui</Btn></div>

      <Screen className="space-y-6 pt-2">
        {/* Kartu Utama: Kekayaan Keluarga */}
        <Card className="bg-surface border border-line shadow-float p-5 space-y-4">
          <div>
            <Eyebrow>KEKAYAAN KELUARGA</Eyebrow>
            <div className="text-[32px] font-display font-semibold text-ink tracking-tight mt-0.5">
              {rp(totalKas)}
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-sage font-medium mt-1">
              <span>▲ {rp(incomeMonth - expenseMonth)}</span>
              <span className="text-muted">bulan ini</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-line/70">
            <div>
              <div className="text-[10px] text-muted font-medium tracking-wide">UANG BEBAS</div>
              <div className="text-[13px] font-semibold text-ink mt-0.5">{rpShort(totalKas)}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted font-medium tracking-wide">HUTANG</div>
              <div className="text-[13px] font-semibold text-terra mt-0.5">
                {sisaUtang > 0 ? `−${rpShort(sisaUtang)}` : "Rp0"}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted font-medium tracking-wide">BERSIH</div>
              <div className="text-[13px] font-semibold text-ink mt-0.5">{rpShort(kekayaanBersih)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line/70">
            <div className="bg-sand/30 rounded-2xl p-2.5">
              <span className="text-[11px] text-muted block">Pemasukan bulan ini</span>
              <span className="text-[14px] font-semibold text-sage">+{rpShort(incomeMonth)}</span>
            </div>
            <div className="bg-sand/30 rounded-2xl p-2.5">
              <span className="text-[11px] text-muted block">Pengeluaran bulan ini</span>
              <span className="text-[14px] font-semibold text-ink">−{rpShort(expenseMonth)}</span>
            </div>
          </div>
        </Card>

        {/* Menu Keuangan (5 Grid Akses Cepat Lengkap) */}
        <div>
          <SectionTitle>Menu Keuangan</SectionTitle>
          <div className="grid grid-cols-5 gap-2">
            <button
              onClick={() => {
                setSheetMode("catat");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-terra/10 text-terra flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Catat</span>
            </button>

            <button
              onClick={() => {
                setSheetMode("transfer");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M7 10h14l-4-4M17 14H3l4 4" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Transfer</span>
            </button>

            <button
              onClick={() => {
                setPeriod("all");
                setHistoryPage(0);
                setSheetMode("transaksi");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="4" y="4" width="16" height="16" rx="2.5" />
                  <path d="M8 9h8M8 13h6M8 17h4" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Transaksi</span>
            </button>

            <button
              onClick={() => {
                setWalletToDelete(null);
                setShowAddWallet(false);
                setSheetMode("dompet");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="3" y="6" width="18" height="12" rx="2.5" />
                  <path d="M16 12h2" />
                  <circle cx="16" cy="12" r="1" fill="currentColor" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Dompet</span>
            </button>

            <button
              onClick={() => {
                setEditCatId(null);
                setSheetMode("budget");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M18 20V10M12 20V4M6 20v-6" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Budget</span>
            </button>
          </div>
        </div>

        {/* Dompet & Kartu */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <SectionTitle>Dompet & Kartu</SectionTitle>
            <button
              onClick={() => {
                setWalletToDelete(null);
                setShowAddWallet(true);
                setSheetMode("dompet");
              }}
              className="text-[12px] text-terra font-semibold active:opacity-75"
            >
              + Tambah
            </button>
          </div>
          <WalletCarousel wallets={walletBalances} />
        </div>

        {/* Sorotan Perlu Perhatian */}
        <div>
          <SectionTitle>Perlu Perhatian</SectionTitle>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to="/utang" className="block">
              <Card className="p-3.5 bg-surface border border-line active:opacity-80 h-full">
                <span className="text-[10px] text-muted font-semibold block uppercase">Sisa Utang</span>
                <span className="text-[16px] font-bold text-terra mt-1 block">{rpShort(debtSum.hutang)}</span>
                <span className="text-[10px] text-muted font-semibold block uppercase mt-1.5">Sisa Piutang</span>
                <span className="text-[14px] font-bold text-sage block">{rpShort(debtSum.piutang)}</span>
              </Card>
            </Link>

            <Card className="p-3.5 bg-surface border border-line">
              <span className="text-[10px] text-muted font-semibold block uppercase">Cicilan Aktif</span>
              <span className="text-[16px] font-bold text-ink mt-1 block">{activeCicilan.length}</span>
              <span className="text-[11px] text-muted mt-0.5 block">
                {activeCicilan[0]?.due_date ? `Jatuh tempo ${shortDate(new Date(activeCicilan[0].due_date))}` : "Lancar"}
              </span>
            </Card>

            <Btn variant="secondary"
              className="!h-auto !p-3.5 !rounded-[28px] !block text-left border border-line"
              onClick={() => {
                setEditCatId(null);
                setSheetMode("budget");
              }}
            >
              <span className="text-[10px] text-muted font-semibold block uppercase">Lampaui Budget</span>
              <span className={`text-[16px] font-bold mt-1 block ${overBudgetCategories.length > 0 ? "text-terra" : "text-sage"}`}>
                {overBudgetCategories.length}
              </span>
              <span className="text-[11px] text-muted mt-0.5 block">dari {categories.length} kategori</span>
            </Btn>

            <Card className="p-3.5 bg-surface border border-line">
              <span className="text-[10px] text-muted font-semibold block uppercase">Tagihan Mendatang</span>
              <span className="text-[16px] font-bold text-ink mt-1 block">{upcomingBills.length}</span>
              <span className="text-[11px] text-muted mt-0.5 block truncate">
                {upcomingBills[0]?.name || "Tidak ada tagihan"}
              </span>
            </Card>
          </div>
        </div>

        {/* Transaksi Terakhir */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <SectionTitle>Transaksi Terakhir</SectionTitle>
            <button
              onClick={() => {
                setPeriod("all");
                setHistoryPage(0);
                setSheetMode("transaksi");
              }}
              className="text-[12px] text-terra font-semibold active:opacity-75"
            >
              Lihat Semua
            </button>
          </div>
          <Card className="p-0 overflow-hidden bg-surface border border-line">
            {transactions.slice(0, 5).map((t, idx) => {
              const w = wallets.find((item) => item.id === t.wallet_id);
              const cat = categories.find((c) => c.id === t.category_id);
              const isIncome = t.type === "income";
              const isTransfer = t.type === "transfer";
              return (
                <div
                  key={t.id}
                  className={`px-3.5 py-2.5 flex items-center justify-between ${
                    isIncome ? "bg-sage/10" : isTransfer ? "bg-sand/40" : "bg-terra/[0.07]"
                  } ${idx !== 0 ? "border-t border-line/60" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-[14px] ${
                        isIncome
                          ? "bg-sage/15 text-sage"
                          : isTransfer
                          ? "bg-sand text-ink"
                          : "bg-terra/10 text-terra"
                      }`}
                    >
                      {isIncome ? "↙" : isTransfer ? "⇄" : "↗"}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink">{cat?.name || (isIncome ? "Pemasukan" : isTransfer ? "Transfer" : "Pengeluaran")}</div>
                      <div className="text-[11px] text-ink/70 break-words">Ket: {t.note || "—"}</div>
                      <div className="text-[11px] text-muted">
                        {shortDate(new Date(t.date))} · {w?.name || "Dompet"}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[13px] font-bold ${
                      isIncome ? "text-sage" : "text-ink"
                    }`}
                  >
                    {isIncome ? `+${rp(t.amount)}` : `−${rp(t.amount)}`}
                  </span>
                </div>
              );
            })}
            {transactions.length === 0 && (
              <div className="p-6 text-center text-muted text-[13px]">Belum ada riwayat transaksi.</div>
            )}
          </Card>
        </div>

        {/* Ringkasan Visual 6 Bulan */}
        <Card className="p-4 bg-surface border border-line space-y-3">
          <div className="flex items-center justify-between">
            <Eyebrow>RINGKASAN VISUAL</Eyebrow>
            <span className="text-[11px] text-muted">6 Bulan Terakhir</span>
          </div>
          <div className="h-32 flex items-end justify-between gap-2 pt-4">
            {monthlyChart.months.map((m) => {
              const incH = Math.max(8, Math.round((m.inc / monthlyChart.maxVal) * 90));
              const expH = Math.max(8, Math.round((m.exp / monthlyChart.maxVal) * 90));
              return (
                <div key={m.key} className="flex-1 flex flex-col items-center gap-1.5">
                  <div className="w-full flex items-end justify-center gap-1 h-24">
                    <div style={{ height: `${incH}%` }} className="w-2.5 bg-sage/80 rounded-t-sm" title={`Masuk: ${rp(m.inc)}`} />
                    <div style={{ height: `${expH}%` }} className="w-2.5 bg-terra/80 rounded-t-sm" title={`Keluar: ${rp(m.exp)}`} />
                  </div>
                  <span className="text-[10px] text-muted font-medium">{m.label}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-center gap-4 text-[11px] text-muted pt-2 border-t border-line/50">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sage" /> Pemasukan
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-terra" /> Pengeluaran
            </span>
          </div>
        </Card>
      </Screen>

      {sheetMode === "catat" && (
        <CatatSheet onClose={() => setSheetMode("none")} me={me} wallets={wallets} categories={categories} walletBalances={walletBalances} />
      )}
      {sheetMode === "transfer" && (
        <TransferSheet onClose={() => setSheetMode("none")} me={me} wallets={wallets} walletBalances={walletBalances} />
      )}

      {/* Sheet Semua Transaksi (Riwayat Lengkap) */}
      {sheetMode === "transaksi" && (
        <Sheet
            open={true}
            onClose={() => setSheetMode("none")}
            title="Riwayat Transaksi"
            className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
          >
          <div className="flex flex-col h-[calc(100dvh-175px)] max-h-[calc(100dvh-175px)] min-h-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2 py-1">
              <TransactionFilters
                walletId={filterWalletId}
                setWalletId={(v) => { setFilterWalletId(v); setHistoryPage(0); }}
                wallets={wallets}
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
                period={`${PERIODS.find(([id]) => id === period)?.[1] ?? "Semua Periode"}...`}
                disabled={invalidRange || searchTx !== historySearch} 
              />
            </div>

            {invalidRange && <p role="alert" className="text-xs text-terra">Pilih tanggal awal dan akhir yang valid.</p>}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-1">
            
              {groupTransactionsByDate(filteredTransactions).map(([day, items]) => (
                <div key={day} className="rounded-2xl border border-line bg-surface overflow-hidden">
                  <div className="px-3 py-2 text-[12px] font-semibold text-muted bg-sand/50 border-b border-line/60">{dayLabel(day)}</div>
                  <div className="divide-y divide-line/60">
              {items.map((t) => {
                const w = wallets.find((item) => item.id === t.wallet_id);
                const cat = categories.find((c) => c.id === t.category_id);
                const isIncome = t.type === "income";
                const isTransfer = t.type === "transfer";
              
                return (
                <div key={t.id} className="space-y-2">
                  <div
                    className={`p-3 flex items-center justify-between gap-2 ${
                      isIncome
                        ? "bg-sage/10"
                        : isTransfer
                        ? "bg-sand/40"
                        : "bg-terra/[0.07]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-bold text-[13px] ${
                          isIncome
                            ? "bg-sage/15 text-sage"
                            : isTransfer
                            ? "bg-sand text-ink"
                            : "bg-terra/10 text-terra"
                        }`}
                      >
                        {isIncome ? "↙" : isTransfer ? "⇄" : "↗"}
                      </span>
            
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-ink">
                          {cat?.name ||
                            (isIncome
                              ? "Pemasukan"
                              : isTransfer
                              ? "Transfer"
                              : "Pengeluaran")}
                        </div>
            
                        <div className="text-[11px] text-ink/70 break-words">
                          Ket: {t.note || "—"}
                        </div>
            
                        <div className="text-[11px] text-muted">
                          {shortDate(new Date(t.date))} · {w?.name || "Dompet"}
                        </div>
            
                        <div className="text-[13px] font-bold mt-1">
                          <span className={isIncome ? "text-sage" : "text-ink"}>
                            {isIncome ? "+" : "−"}
                            {rp(t.amount)}
                          </span>
                        </div>
                      </div>
                    </div>
            
                    <div className="flex flex-col gap-1 shrink-0">
                      {me.role === "parent" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingTx(null);
                              openEditTransaction(t);
                            }}
                            className="w-9 h-9 rounded-xl bg-surface border border-line text-ink flex items-center justify-center active:scale-95"
                            title="Edit transaksi"
                            aria-label="Edit transaksi"
                          >
                            <Pencil size={16} />
                          </button>
                    
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(null);
                              setDeletingTx(t);
                            }}
                            className="w-9 h-9 rounded-xl bg-surface border border-line text-destructive flex items-center justify-center active:scale-95"
                            title="Hapus transaksi"
                            aria-label="Hapus transaksi"
                          >
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {editingTx?.id === t.id && (
                    <form
                      onSubmit={handleSaveTransaction}
                      className="w-full min-w-0 max-w-full box-border p-4 rounded-2xl border border-sage/30 bg-surface space-y-3 overflow-x-hidden"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-ink text-sm">
                          Edit Transaksi
                        </h3>
                        <button
                          type="button"
                          onClick={() => setEditingTx(null)}
                          className="text-muted text-sm"
                        >
                          ✕ Tutup
                        </button>
                      </div>

                      {t.type === "transfer" ? (
                        <>
                          <Field label="Dompet Asal">
                            <Select
                              value={editTxWalletId}
                              onChange={(e) => setEditTxWalletId(e.target.value)}
                            >
                              <option value="">Pilih Dompet Asal</option>
                              {wallets.map((w) => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                              ))}
                            </Select>
                          </Field>
                      
                          <Field label="Dompet Tujuan">
                            <Select
                              value={editTxToWalletId}
                              onChange={(e) => setEditTxToWalletId(e.target.value)}
                            >
                              <option value="">Pilih Dompet Tujuan</option>
                              {wallets.map((w) => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                              ))}
                            </Select>
                          </Field>
                      
                          <Field label="Biaya Admin (Rp)">
                            <TextInput
                              type="text"
                              inputMode="numeric"
                              placeholder="0"
                              value={editTxFee}
                              onChange={(e) => setEditTxFee(fmtAmountInput(e.target.value))}
                            />
                          </Field>
                        </>
                      ) : (
                        <>
                          <Field label="Dompet">
                            <Select
                              value={editTxWalletId}
                              onChange={(e) => setEditTxWalletId(e.target.value)}
                            >
                              <option value="">Pilih Dompet</option>
                              {wallets.map((w) => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                              ))}
                            </Select>
                          </Field>
                      
                          <Field label="Kategori">
                            <Select
                              value={editTxCategoryId}
                              onChange={(e) => setEditTxCategoryId(e.target.value)}
                            >
                              <option value="">Tanpa Kategori</option>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </Select>
                          </Field>
                        </>
                      )}

                      
                      <Field label="Jenis Transaksi">
                        <Select
                          value={editTxType}
                          onChange={(e) =>
                            setEditTxType(e.target.value as "income" | "expense")
                          }
                        >
                          <option value="expense">Pengeluaran</option>
                          <option value="income">Pemasukan</option>
                        </Select>
                      </Field>
                  
                      <Field label="Nominal (Rp)">
                        <TextInput
                          required
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={editTxAmount}
                          onChange={(e) => setEditTxAmount(fmtAmountInput(e.target.value))}
                        />
                      </Field>
                  
                      <Field label="Tanggal Transaksi">
                        <input
                          type="date"
                          required
                          value={editTxDate}
                          onChange={(e) => setEditTxDate(e.target.value)}
                          className="w-full h-11 min-w-0 box-border rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none"
                        />
                      </Field>
                  
                      <Field label="Dompet">
                        <Select
                          value={editTxWalletId}
                          onChange={(e) => setEditTxWalletId(e.target.value)}
                        >
                          <option value="">Pilih Dompet</option>
                          {wallets.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                  
                      <Field label="Kategori">
                        <Select
                          value={editTxCategoryId}
                          onChange={(e) => setEditTxCategoryId(e.target.value)}
                        >
                          <option value="">Tanpa Kategori</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                  
                      <Field label="Keterangan">
                        <TextInput
                          placeholder="Keterangan transaksi..."
                          value={editTxNote}
                          onChange={(e) => setEditTxNote(e.target.value)}
                        />
                      </Field>
                  
                      <div className="flex gap-2 pt-2">
                        <Btn
                          type="button"
                          variant="ghost"
                          className="flex-1"
                          onClick={() => setEditingTx(null)}
                        >
                          Batal
                        </Btn>
                        <Btn
                          type="submit"
                          className="flex-1"
                          disabled={savingTx}
                        >
                          {savingTx ? "Menyimpan..." : "Simpan Perubahan"}
                        </Btn>
                      </div>
                    </form>
                  )}

                  {deletingTx?.id === t.id && (
                    <div className="p-3 rounded-xl border border-destructive/30 bg-destructive/5 space-y-2">
                      <p className="text-[13px] font-semibold text-ink">
                        Hapus transaksi ini?
                      </p>
                      <p className="text-[11px] text-muted">
                        Transaksi yang dihapus tidak dapat dikembalikan.
                      </p>
            
                      <div className="flex gap-2">
                        <Btn
                          type="button"
                          variant="secondary"
                          className="flex-1"
                          disabled={deletingTxBusy}
                          onClick={() => setDeletingTx(null)}
                        >
                          Batal
                        </Btn>
            
                        <Btn
                          type="button"
                          className="flex-1 bg-destructive text-destructive-foreground"
                          disabled={deletingTxBusy}
                          onClick={handleDeleteTransaction}
                        >
                          {deletingTxBusy ? "Menghapus..." : "Ya, Hapus"}
                        </Btn>
                      </div>
                    </div>
                  )}
                </div>
              );
              })}</div></div>))}

            {history.isFetching && <p className="text-muted text-sm" role="status">Memuat transaksi…</p>}
            {history.isError && <div role="alert" className="text-terra text-sm">Riwayat belum tersedia. <Btn variant="ghost" onClick={() => history.refetch()}>Coba lagi</Btn></div>}
            {!history.isFetching && !history.isError && filteredTransactions.length === 0 && (
              <div className="p-8 text-center text-muted text-[13px]">
                Tidak ada transaksi yang cocok.
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Btn variant="secondary" aria-label="Halaman transaksi sebelumnya" disabled={historyPage === 0 || history.isFetching} onClick={() => setHistoryPage((p) => p - 1)}>‹</Btn>
            <span className="text-muted text-[12px]">Halaman {historyPage + 1}</span>
            <Btn variant="secondary" aria-label="Halaman transaksi berikutnya" disabled={!history.data?.hasNext || history.isFetching} onClick={() => setHistoryPage((p) => p + 1)}>›</Btn>
          </div>
        </div>
      </Sheet>
      )}
      
      {/* Sheet Kelola & Tambah Dompet */}
      {sheetMode === "dompet" && (
        <Sheet
          open={true}
          onClose={() => { if (deletingWallet) return; setWalletToDelete(null); setSheetMode("none"); }}
          title={showAddWallet ? "Tambah Dompet Baru" : "Daftar Dompet"}
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >

        {walletToDelete ? (
          <div className="space-y-3" role="alert">
            <p className="font-semibold break-words">Hapus dompet {walletToDelete.name}?</p>
            <p className="text-[13px] text-muted">Semua transaksi terkait dompet ini, termasuk transfer dari atau ke dompet lain, juga akan terhapus. Saldo dan ringkasan keuangan akan berubah. Tindakan ini tidak dapat dibatalkan.</p>
            <div className="flex gap-2">
              <Btn variant="secondary" className="flex-1" disabled={deletingWallet} onClick={() => setWalletToDelete(null)}>Batal</Btn>
              <Btn className="flex-1 bg-destructive text-destructive-foreground" disabled={deletingWallet} onClick={handleDeleteWallet}><Trash2 size={16} />{deletingWallet ? "Menghapus…" : "Ya, Hapus"}</Btn>
            </div>
          </div>
        ) : showAddWallet ? (
          <form onSubmit={handleAddWallet} className="space-y-4">
            <Field label="Nama Dompet / Rekening">
              <TextInput
                required
                placeholder="Contoh: Nama Bank, GoPay, DANA"
                value={wName}
                onChange={(e) => setWName(e.target.value)}
              />
            </Field>

            <Field label="Jenis Dompet">
              <Select value={wKind} onChange={(e) => setWKind(e.target.value as any)}>
                <option value="bank">Rekening Bank</option>
                <option value="ewallet">E-Wallet</option>
                <option value="cash">Uang Tunai</option>
              </Select>
            </Field>

            <Field label="4 Digit Terakhir / Catatan (opsional)">
              <TextInput
                placeholder="Contoh: 1234 atau Kas Harian"
                value={wLast4}
                onChange={(e) => setWLast4(e.target.value)}
              />
            </Field>

            <Field label="Pemilik Dompet">
              <Select value={wOwner} onChange={(e) => setWOwner(e.target.value)}>
                <option value="">Keluarga (khusus orang tua)</option>
                {members.filter((m) => m.role === "child" && !m.is_pet).map((m) => (
                  <option key={m.id} value={m.id}>{m.name} (anak)</option>
                ))}
              </Select>
            </Field>

            <Field label="Warna Kartu Dompet">
              <div className="flex items-center gap-2.5 overflow-x-auto py-1.5 -mr-4 pr-4 no-scrollbar">
                {WALLET_PALETTE.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setWColor(c.id)}
                    className={`w-7 h-7 rounded-full shrink-0 ${c.bg} flex items-center justify-center`}
                    title={c.label}
                  >
                    {wColor === c.id && (
                      <span className="text-white text-[12px] font-bold leading-none">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </Field>


            <div className="flex gap-2 pt-2">
              <Btn
                type="button"
                variant="ghost"
                onClick={() => setShowAddWallet(false)}
                className="flex-1"
              >
                Batal
              </Btn>
              <Btn type="submit" disabled={busy} className="flex-1">
                {busy ? "Menyimpan…" : "Simpan"}
              </Btn>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-muted">Total {wallets.length} Akun</span>
              <button
                onClick={() => setShowAddWallet(true)}
                className="text-[13px] text-terra font-semibold"
              >
                + Tambah Akun
              </button>
            </div>

            <div className="max-h-[50vh] overflow-y-auto space-y-2.5 pr-1">
              {walletBalances.map((w) => {
                const currentColorObj = WALLET_PALETTE.find((c) => c.id === w.color);
                const isEditingThisColor = editingWalletColorId === w.id;

                return (
                  <div
                    key={w.id}
                    className="p-3.5 bg-sand/30 rounded-2xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {/* 1. Bulatan warna dompet (klik untuk ubah warna) */}
                      <button
                        type="button"
                        onClick={() => setEditingWalletColorId(isEditingThisColor ? null : w.id)}
                        className={`w-6 h-6 rounded-full shrink-0 ${currentColorObj?.bg || "bg-terra"} flex items-center justify-center`}
                        title="Klik untuk ubah warna"
                      >
                        <span className="text-[9px] text-white/90">✎</span>
                      </button>

                      {/* 2. Informasi Nama & Tipe Dompet */}
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] text-muted uppercase font-semibold">{w.kind}</div>
                        <div className="text-[14px] font-semibold text-ink mt-0.5 break-words">{w.name}</div>
                        <div className="text-[11px] text-muted">
                          {w.last4 ? `•••• ${w.last4}` : w.label || "Akun Aktif"}
                        </div>
                      </div>

                      {/* 3. Saldo */}
                      <div className="text-right min-w-0">
                        <span className="text-[10px] text-muted block font-medium">Saldo</span>
                        <span className="text-[14px] font-bold text-ink break-all">{rp(w.balance)}</span>
                      </div>

                      {/* 4. Tombol Hapus Dompet */}
                      <Btn
                        variant="ghost"
                        className="!h-10 !w-10 !p-0 shrink-0 text-destructive"
                        aria-label={`Hapus dompet ${w.name}`}
                        title={`Hapus dompet ${w.name}`}
                        onClick={() => setWalletToDelete(w)}
                      >
                        <Trash2 size={18} />
                      </Btn>
                    </div>

                    {/* 5. Deretan warna yang terbuka saat bulatan warna di atas diklik */}
                    {isEditingThisColor && (
                      <div className="pt-2 border-t border-line/60">
                        <div className="text-[11px] font-medium text-muted mb-1.5">Pilih warna baru:</div>
                        <div className="flex items-center gap-2 overflow-x-auto py-1 no-scrollbar">
                          {WALLET_PALETTE.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleUpdateWalletColor(w.id, c.id)}
                              className={`w-6 h-6 rounded-full shrink-0 ${c.bg} flex items-center justify-center`}
                              title={c.label}
                            >
                              {w.color === c.id && (
                                <span className="text-white text-[10px] font-bold leading-none">✓</span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {!wallets.length && <p className="text-muted text-[13px] text-center py-3">Belum ada dompet.</p>}
          </div>
        )}
      </Sheet>
      )}
      
      {/* Sheet Anggaran / Budget Lengkap */}
      {sheetMode === "budget" && (
        <Sheet
          open={true}
          onClose={() => setSheetMode("none")}
          title="Anggaran Bulanan"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >

        <div className="space-y-4">
          <div className="bg-sand/40 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-muted">Total Terpakai Bulan Ini</span>
              <span className="font-semibold text-ink">
                {rp(totalSpentInBudget)} / {totalBudgeted > 0 ? rp(totalBudgeted) : "Belum diatur"}
              </span>
            </div>
            {totalBudgeted > 0 && (
              <ProgressBar
                pct={(totalSpentInBudget / totalBudgeted) * 100}
                tone={totalSpentInBudget > totalBudgeted ? "terra" : "sage"}
              />
            )}
          </div>

          {editCatId ? (
            <form onSubmit={handleSaveBudget} className="p-4 bg-surface border border-line rounded-2xl space-y-3">
              <div className="text-[13px] font-semibold text-ink">
                Ubah Nama & Batas Anggaran
              </div>
              <Field label="Nama Kategori">
                <TextInput
                  required
                  placeholder="Nama kategori..."
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                />
              </Field>
              <Field label="Nominal Budget Bulanan (Rp)">
                <TextInput
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={editBudgetAmount}
                  onChange={(e) => setEditBudgetAmount(fmtAmountInput(e.target.value))}
                />
              </Field>

              <div className="flex gap-2">
                <Btn
                  type="button"
                  variant="ghost"
                  onClick={() => setEditCatId(null)}
                  className="flex-1"
                >
                  Batal
                </Btn>
                <Btn type="submit" disabled={busy} className="flex-1">
                  {busy ? "Menyimpan…" : "Simpan Perubahan"}
                </Btn>
              </div>
            </form>

          ) : (
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-muted font-medium">Batas Anggaran per Kategori</span>
              <span className="text-[11px] text-muted">Klik kategori untuk ubah limit</span>
            </div>
          )}

          <div className="max-h-[48vh] overflow-y-auto space-y-2.5 pr-1">
            {categoryBudgets.map((cat) => (
              <div
                key={cat.id}
                onClick={() => {
                  setEditCatId(cat.id);
                  setEditCatName(cat.name);
                  setEditBudgetAmount(cat.budget ? fmtAmountInput(String(cat.budget)) : "");
                }}

                className="p-3.5 bg-sand/30 hover:bg-sand/50 transition-colors rounded-2xl cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px]">{"🏷️"}</span>
                    <span className="text-[13px] font-semibold text-ink">{cat.name}</span>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-[12px] font-bold ${
                        cat.status.over ? "text-terra" : "text-ink"
                      }`}
                    >
                      {rp(cat.spent)}
                    </span>
                    <span className="text-[11px] text-muted block">
                      dari {cat.budget > 0 ? rp(cat.budget) : "Rp0"}
                    </span>
                  </div>
                </div>

                {cat.budget > 0 ? (
                  <div className="space-y-1">
                    <ProgressBar pct={cat.status.pct} tone={cat.status.over ? "terra" : "sage"} />
                    <div className="flex justify-between text-[10px] text-muted">
                      <span>{Math.round(cat.status.pct)}% terpakai</span>
                      <span>
                        {cat.status.over
                          ? `Lewat ${rp(cat.spent - cat.budget)}`
                          : `Sisa ${rp(cat.status.remaining)}`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-terra font-medium">Belum ada batas anggaran</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </Sheet>
      )}
      
    </div>
  );
}
