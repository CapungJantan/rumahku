import { createFileRoute, Link } from "@tanstack/react-router";
import { debtsQuery, debtTotals } from "@/lib/debts";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { Trash2, BanknoteArrowDown, BanknoteArrowUp, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, transactionHistoryQuery } from "@/lib/finance.functions";
import { WalletCarousel } from "@/components/app/wallet-carousel";
import { Balance, BalanceToggle } from "@/components/app/balance-visibility";
import { cardDebtTotal, cashTotal } from "@/lib/wallet";
import { deleteWallet } from "@/lib/wallet-actions";
import { TransactionSpotlight } from "@/components/app/transaction-spotlight";
import { TransactionFilters } from "@/components/app/transaction-filters";
import { TransactionExport } from "@/components/app/transaction-export";
import { PERIODS, type Period } from "@/lib/transaction-period";
import type { Wallet, Tx } from "@/lib/data";
import { rp, rpShort, shortDate, toISODate, parseDate, parseAmount, fmtAmountInput } from "@/lib/format";
import {
  Btn,
  Card,
  Chip,
  Eyebrow,
  Field,
  ProgressBar,
  Screen,
  SectionTitle,
  Sheet,
  TextInput,
  Select,
} from "@/components/app/ui";
import { Money } from "@/components/app/money";

const WALLET_PALETTE = [
  { id: "ink", bg: "bg-[#222222]", hex: "#222222", label: "Hitam Arang" },
  { id: "terra", bg: "bg-[#C65A33]", hex: "#C65A33", label: "Terakota" },
  { id: "yellow", bg: "bg-[#E5A93C]", hex: "#E5A93C", label: "Kuning Mustard" },
  { id: "orange", bg: "bg-[#E67E22]", hex: "#E67E22", label: "Orange Segar" },
  { id: "pink", bg: "bg-[#D85A8A]", hex: "#D85A8A", label: "Merah Muda (Pink)" },
  { id: "navy", bg: "bg-[#244B7A]", hex: "#244B7A", label: "Biru Navy" },
  { id: "sky", bg: "bg-[#2980B9]", hex: "#2980B9", label: "Biru Langit" },
  { id: "teal", bg: "bg-[#16A085]", hex: "#16A085", label: "Biru Toska" },
  { id: "green", bg: "bg-[#2D8A4E]", hex: "#2D8A4E", label: "Hijau Daun" },
  { id: "sage", bg: "bg-[#6F8F72]", hex: "#6F8F72", label: "Hijau Sage" },
  { id: "purple", bg: "bg-[#7D3C98]", hex: "#7D3C98", label: "Ungu Violet" },
  { id: "rose", bg: "bg-[#C0392B]", hex: "#C0392B", label: "Merah Marun" },
  { id: "brown", bg: "bg-[#5D4037]", hex: "#5D4037", label: "Cokelat Kopi" },
  { id: "steel", bg: "bg-[#4A5568]", hex: "#4A5568", label: "Abu Baja" },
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
      { title: "Keuangan · Ruma" },
      { name: "description", content: "Ringkasan kekayaan, dompet, dan arus kas keluarga." },
      { property: "og:title", content: "Keuangan · Ruma" },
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
  const [sheetMode, setSheetMode] = useState<"none" | "transaksi" | "dompet" | "budget">("none");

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

  const historyFilters = { page: historyPage, type: filterTxType, ...range, categoryId: filterCategory, walletId: filterWalletId, search: historySearch };
  const history = useQuery({
    ...transactionHistoryQuery(historyFilters),
    enabled: sheetMode === "transaksi" && !invalidRange,
  });
  const filteredTransactions = invalidRange ? [] : history.data?.rows ?? [];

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
  
  const [editTxType, setEditTxType] = useState<"income" | "expense" | "transfer">("expense");
  const [editTxToWalletId, setEditTxToWalletId] = useState("");
  const [editTxFee, setEditTxFee] = useState("0");

  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxDate, setEditTxDate] = useState("");
  const [editTxWalletId, setEditTxWalletId] = useState("");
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
    return cashTotal(walletBalances);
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

  const kekayaanBersih = totalKas - sisaUtang - cardDebtTotal(walletBalances);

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
    setEditTxToWalletId(t.to_wallet_id ?? "");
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

    if (editTxType === "transfer") {
      if (!editTxToWalletId) {
        toast.error("Dompet tujuan wajib dipilih.");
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

      // 2. Simpan transaksi yang sudah diedit dengan ID & pencatat asli
      const { error: insError } = await supabase
        .from("transactions")
        .insert({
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
    <div>
      <Screen className="space-y-6 pt-2">
        {/* Kartu Utama: Kekayaan Keluarga */}
        <Card className="bg-surface border border-line shadow-float p-5 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Eyebrow>KEKAYAAN KELUARGA</Eyebrow>
              <BalanceToggle />
            </div>
            <div className="text-[length:clamp(22px,8.5vw,32px)] sm:text-[40px] font-display font-semibold text-ink tracking-tight mt-0.5">
              <Balance value={totalKas} />
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-sage font-medium mt-1">
              <span>▲ <Balance value={incomeMonth - expenseMonth} /></span>
              <span className="text-muted">bulan ini</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-line/70">
            <div>
              <div className="text-[10px] text-muted font-medium tracking-wide">UANG BEBAS</div>
              <div className="text-[13px] font-semibold text-ink mt-0.5"><Balance short value={totalKas} /></div>
            </div>
            <div>
              <div className="text-[10px] text-muted font-medium tracking-wide">HUTANG</div>
              <div className="text-[13px] font-semibold text-terra mt-0.5">
                {sisaUtang > 0 ? <Money short sign="−" value={sisaUtang} /> : <Money value={0} />}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted font-medium tracking-wide">BERSIH</div>
              <div className="text-[13px] font-semibold text-ink mt-0.5"><Balance short value={kekayaanBersih} /></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line/70">
            <div className="bg-sand/30 rounded-2xl p-2.5">
              <span className="text-[11px] text-muted block">Pemasukan bulan ini</span>
              <span className="text-[14px] font-semibold text-sage"><Money short sign="+" value={incomeMonth} /></span>
            </div>
            <div className="bg-sand/30 rounded-2xl p-2.5">
              <span className="text-[11px] text-muted block">Pengeluaran bulan ini</span>
              <span className="text-[14px] font-semibold text-ink"><Money short sign="−" value={expenseMonth} /></span>
            </div>
          </div>
        </Card>

        {/* Menu Keuangan: catat & transfer ada di menu catat cepat melayang */}
        <div>
          <div className="grid grid-cols-5 gap-2">
            <Link
              to="/transaksi"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >

              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="4" y="4" width="16" height="16" rx="2.5" />
                  <path d="M8 9h8M8 13h6M8 17h4" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Transaksi</span>
            </Link>

            <Link
              to="/dompet"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >

              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
                  <path d="M16 3H8a2 2 0 0 0-2 2v2h12V5a2 2 0 0 0-2-2Z" />
                  <circle cx="16" cy="14" r="1.5" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Dompet</span>
            </Link>

            <Link
              to="/anggaran"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Anggaran</span>
            </Link>

            <Link
              to="/utang"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18M7 15h4" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink text-center leading-tight">Pinjaman</span>
            </Link>

            <Link
              to="/wishlist"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink text-center leading-tight">Wishlist</span>
            </Link>

            <Link
              to="/goals"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" />
                  <circle cx="12" cy="12" r="6" />
                  <circle cx="12" cy="12" r="2" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink text-center leading-tight">Goals</span>
            </Link>

            <Link
              to="/cicilan"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18M8 15l3 3 5-5" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink text-center leading-tight">Cicilan</span>
            </Link>

            <Link
              to="/aset"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10M10 20v-5h4v5" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink text-center leading-tight">Aset</span>
            </Link>

            <Link
              to="/laporan"
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand/70 text-ink flex items-center justify-center">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M4 4v16h16" /><path d="M7 14l4-4 3 3 5-6" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink text-center leading-tight">Laporan</span>
            </Link>

          </div>
        </div>

        {/* Carousel Dompet Real-time */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <SectionTitle>Dompet & Rekening</SectionTitle>
            <Link to="/dompet" className="text-[12px] font-medium text-terra hover:underline">
              Kelola
            </Link>
          </div>
          <WalletCarousel
            wallets={walletBalances}
          />
        </div>

        {/* Peringatan Kategori Melebihi Anggaran */}
        {overBudgetCategories.length > 0 && (
          <div className="space-y-2">
            <SectionTitle>Peringatan Anggaran</SectionTitle>
            <div className="space-y-2">
              {overBudgetCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3 bg-terra/10 border border-terra/20 rounded-2xl flex items-center justify-between"
                >
                  <div className="space-y-0.5">
                    <span className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                      <span>⚠️</span> {cat.name}
                    </span>
                    <span className="text-[11px] text-terra block">
                      Lewat <Money value={cat.spent - cat.budget} /> dari limit <Money value={cat.budget} />
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setEditCatId(cat.id);
                      setEditCatName(cat.name);
                      setEditBudgetAmount(fmtAmountInput(String(cat.budget)));
                      setSheetMode("budget");
                    }}
                    className="px-2.5 py-1 bg-surface border border-terra/30 text-terra text-[11px] font-medium rounded-xl active:scale-95 transition-transform"
                  >
                    Sesuaikan
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tagihan & Pengingat Cicilan Mendatang */}
        <div className="space-y-2">
          <div className="flex items-center justify-between mb-1">
            <SectionTitle>Tagihan & Utang Berjalan</SectionTitle>
            <Link to="/utang" className="text-[12px] font-medium text-terra hover:underline">
              Buka Manajemen Utang →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Card className="p-3 bg-surface border border-line">
              <span className="text-[11px] text-muted block">Total Utang & Cicilan</span>
              <span className="text-[14px] font-semibold text-terra mt-0.5 block"><Money value={sisaUtang} /></span>
              <span className="text-[10px] text-muted mt-1 block">
                {activeCicilan.length} cicilan aktif
              </span>
            </Card>

            <Card className="p-3 bg-surface border border-line">
              <span className="text-[11px] text-muted block">Jatuh Tempo Terdekat</span>
              <span className="text-[14px] font-semibold text-ink mt-0.5 block">
                {upcomingBills[0] ? <Money value={Number(upcomingBills[0].amount)} /> : "Tidak ada"}
              </span>
              <span className="text-[10px] text-muted mt-1 block">
                {upcomingBills[0]?.due_date ? shortDate(parseDate(upcomingBills[0].due_date)) : "Semua tagihan aman"}
              </span>
            </Card>
          </div>
        </div>

        {/* Riwayat Transaksi Terakhir dengan Efek Spotlight */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <SectionTitle>Transaksi Terakhir</SectionTitle>
            <Link to="/transaksi" className="text-[12px] font-medium text-terra hover:underline">
              Lihat Semua
            </Link>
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
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isIncome
                          ? "bg-sage/15 text-sage"
                          : isTransfer
                          ? "bg-sand/70 text-ink"
                          : "bg-terra/15 text-terra"
                      }`}
                    >
                      {isIncome ? <BanknoteArrowDown size={16} aria-hidden="true" /> : isTransfer ? <Repeat2 size={16} aria-hidden="true" /> : <BanknoteArrowUp size={16} aria-hidden="true" />}
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-ink line-clamp-1">
                        {t.note || cat?.name || (isTransfer ? "Transfer Saldo" : "Transaksi")}
                      </div>
                      <div className="text-[11px] text-muted flex items-center gap-1.5">
                        <span>{shortDate(parseDate(t.date))}</span>
                        <span>•</span>
                        <span>{w?.name || "Dompet"}</span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[13px] font-semibold ${
                      isIncome ? "text-sage" : isTransfer ? "text-ink" : "text-ink"
                    }`}
                  >
                    <Money sign={isIncome ? "+" : "−"} value={t.amount} />
                  </span>
                </div>
              );
            })}
            {transactions.length === 0 && (
              <div className="p-5 text-center text-muted text-[13px]">
                Belum ada transaksi yang dicatat.
              </div>
            )}
          </Card>
        </div>

        {/* Analisis Arus Kas Bulanan */}
        {monthlyChart.months.length > 0 && (
          <div className="space-y-2">
            <SectionTitle>Arus Kas Bulanan</SectionTitle>
            <Card className="p-4 bg-surface border border-line space-y-4">
              <div className="space-y-3">
                {monthlyChart.months.slice(-4).map((m) => {
                  const maxVal = Math.max(
                    monthlyChart.maxVal,
                    1
                  );
                  const incPct = Math.min(100, Math.round((m.inc / maxVal) * 100));
                  const expPct = Math.min(100, Math.round((m.exp / maxVal) * 100));

                  return (
                    <div key={m.key} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-semibold text-ink">{m.label}</span>
                        <span className="text-muted">
                          Bersih:{" "}
                          <strong className={(m.inc - m.exp) >= 0 ? "text-sage" : "text-terra"}>
                            <Money short sign={m.inc - m.exp >= 0 ? "+" : "−"} value={Math.abs(m.inc - m.exp)} />
                          </strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 h-2">
                        <div className="bg-sand/40 rounded-full overflow-hidden flex justify-end">
                          <div className="bg-sage h-full rounded-full" style={{ width: `${incPct}%` }} />
                        </div>
                        <div className="bg-sand/40 rounded-full overflow-hidden">
                          <div className="bg-terra h-full rounded-full" style={{ width: `${expPct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-6 pt-2 border-t border-line/60 text-[11px] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sage inline-block" /> Pemasukan
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-terra inline-block" /> Pengeluaran
                </span>
              </div>
            </Card>
          </div>
        )}
      </Screen>
    </div>
  );
}
