import { createFileRoute, Link } from "@tanstack/react-router";
import { debtsQuery, debtTotals } from "@/lib/debts";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, transactionHistoryQuery } from "@/lib/finance.functions";
import { CatatSheet, TransferSheet } from "@/components/app/finance-sheets";
import { WalletCarousel } from "@/components/app/wallet-carousel";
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
    <div className="min-h-screen mx-auto max-w-[440px]">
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
                  <path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
                  <path d="M16 3H8a2 2 0 0 0-2 2v2h12V5a2 2 0 0 0-2-2Z" />
                  <circle cx="16" cy="14" r="1.5" />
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
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </span>
              <span className="text-[11px] font-medium text-ink">Anggaran</span>
            </button>
          </div>
        </div>

        {/* Carousel Dompet Real-time */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <SectionTitle>Dompet & Rekening</SectionTitle>
            <button
              onClick={() => {
                setWalletToDelete(null);
                setShowAddWallet(false);
                setSheetMode("dompet");
              }}
              className="text-[12px] font-medium text-terra hover:underline"
            >
              Kelola
            </button>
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
                      Lewat {rp(cat.spent - cat.budget)} dari limit {rp(cat.budget)}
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
              <span className="text-[14px] font-semibold text-terra mt-0.5 block">{rp(sisaUtang)}</span>
              <span className="text-[10px] text-muted mt-1 block">
                {activeCicilan.length} cicilan aktif
              </span>
            </Card>

            <Card className="p-3 bg-surface border border-line">
              <span className="text-[11px] text-muted block">Jatuh Tempo Terdekat</span>
              <span className="text-[14px] font-semibold text-ink mt-0.5 block">
                {upcomingBills[0] ? rp(Number(upcomingBills[0].amount)) : "Tidak ada"}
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
            <button
              onClick={() => {
                setPeriod("all");
                setHistoryPage(0);
                setSheetMode("transaksi");
              }}
              className="text-[12px] font-medium text-terra hover:underline"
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
                          ? "bg-sand/70 text-ink"
                          : "bg-terra/15 text-terra"
                      }`}
                    >
                      {isIncome ? "↓" : isTransfer ? "⇄" : "↑"}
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
                    {isIncome ? `+${rp(t.amount)}` : `−${rp(t.amount)}`}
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
                            {(m.inc - m.exp) >= 0 ? `+${rpShort((m.inc - m.exp))}` : `−${rpShort(Math.abs((m.inc - m.exp)))}`}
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

      {/* Sheet Catat Transaksi */}
      {sheetMode === "catat" && <CatatSheet
        onClose={() => setSheetMode("none")}
        wallets={wallets}
        categories={categories}
        me={me}
        walletBalances={walletBalances}
      />}

      {/* Sheet Transfer Antar Dompet */}
      {sheetMode === "transfer" && <TransferSheet
        onClose={() => setSheetMode("none")}
        wallets={wallets}
        me={me}
        walletBalances={walletBalances}
      />}

      {/* Sheet Riwayat Lengkap Transaksi */}
      {sheetMode === "transaksi" && (
        <Sheet
          open={true}
          onClose={() => setSheetMode("none")}
          title="Riwayat Transaksi"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
          {/* Cukup bungkus keduanya dengan div ini agar sejajar kiri-kanan */}

          <div className="flex flex-col h-[calc(100dvh-175px)] max-h-[calc(100dvh-175px)] min-h-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 py-1">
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
              period={`${PERIODS.find(([id]) => id === period)?.[1] ?? "Semua Periode"}${range.startDate ? ` · ${range.startDate} – ${range.endDate}` : ""} · ${filterTxType === "all" ? "Semua Tipe" : filterTxType === "income" ? "Pemasukan" : filterTxType === "expense" ? "Pengeluaran" : "Transfer"} · ${categories.find((c) => c.id === filterCategory)?.name ?? "Semua Kategori"}${historySearch ? ` · Cari: ${historySearch}` : ""}`}
              disabled={invalidRange || searchTx !== historySearch}
            />
          </div>

            {invalidRange && <p role="alert" className="text-xs text-terra">Pilih tanggal awal dan akhir yang valid.</p>}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-1">
              {groupTransactionsByDate(filteredTransactions).map(([day, items]) => (
                <div key={day} className="rounded-2xl border border-line bg-surface overflow-hidden">
                  <div className="px-3 py-2 text-[12px] font-semibold text-muted bg-sand/50 border-b border-line/60">
                    {dayLabel(day)}
                  </div>
                  <div className="divide-y divide-line/60">
                    {items.map((t) => {
                      const w = wallets.find((item) => item.id === t.wallet_id);
                      const cat = categories.find((c) => c.id === t.category_id);
                      const isIncome = t.type === "income";
                      const isTransfer = t.type === "transfer";

                      return (
                        <div key={t.id} className="space-y-2">
                          <TransactionSpotlight
                            label={`Pilih transaksi ${t.note || cat?.name || t.type}`}
                            onEdit={me.role === "parent" ? () => { setDeletingTx(null); openEditTransaction(t); } : undefined}
                            onDelete={me.role === "parent" ? () => { setEditingTx(null); setDeletingTx(t); } : undefined}
                            className={`p-3 flex items-center justify-between gap-2 ${
                              isIncome
                                ? "bg-sage/10"
                                : isTransfer
                                ? "bg-sand/40"
                                : "bg-terra/[0.07]"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center font-bold text-[13px] ${
                                  isIncome
                                    ? "bg-sage/15 text-sage"
                                    : isTransfer
                                    ? "bg-sand/70 text-ink"
                                    : "bg-terra/15 text-terra"
                                }`}
                              >
                                {isIncome ? "↓" : isTransfer ? "⇄" : "↑"}
                              </span>
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-ink truncate">
                                  {t.note || cat?.name || (isTransfer ? "Transfer Saldo" : "Transaksi")}
                                </div>
                                <div className="text-[11px] text-muted flex items-center gap-1.5 truncate">
                                  <span className="truncate">{w?.name || "Dompet"}</span>
                                  {cat && (
                                    <>
                                      <span>•</span>
                                      <span className="truncate">{cat.name}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div
                                className={`text-[13px] font-bold ${
                                  isIncome ? "text-sage" : isTransfer ? "text-ink" : "text-ink"
                                }`}
                              >
                                {isIncome ? `+${rp(t.amount)}` : `−${rp(t.amount)}`}
                              </div>
                              {isTransfer && t.fee ? (
                                <div className="text-[10px] text-muted">
                                  Biaya: {rp(t.fee)}
                                </div>
                              ) : null}
                            </div>
                          </TransactionSpotlight>
                        </div>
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

      {/* Sheet Edit Transaksi Minimalis (Dukungan Transfer & Biaya Admin) */}
      {editingTx && (
        <Sheet
          open={true}
          onClose={() => { if (!savingTx) setEditingTx(null); }}
          title="Edit Transaksi"
          className="!pb-4 [&_h2]:!text-[20px]"
        >
          <form
            onSubmit={handleSaveTransaction}
            className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 [&>label]:min-w-0 [&_label]:space-y-1 [&_label>span]:text-[12px] [&_input]:h-10 [&_input]:rounded-lg [&_input]:px-3 [&_input]:text-base [&_select]:h-10 [&_select]:rounded-lg [&_select]:pl-3 [&_select]:pr-8 [&_select]:text-base [&_select]:truncate"
          >
            {editTxType === "transfer" ? (
              <>
                <Field label="Nominal Transfer (Rp)">
                  <TextInput
                    required
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={editTxAmount}
                    onChange={(e) => setEditTxAmount(fmtAmountInput(e.target.value))}
                  />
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
                <Field label="Dari Dompet">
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
                <Field label="Ke Dompet">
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
                <div className="col-span-2 min-w-0">
                  <Field label="Tanggal">
                    <TextInput
                      type="date"
                      required
                      value={editTxDate}
                      onChange={(e) => setEditTxDate(e.target.value)}
                      className="block min-w-0 appearance-none text-left leading-normal [font-family:inherit] [&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0 [&::-webkit-datetime-edit]:leading-normal [&::-webkit-datetime-edit-fields-wrapper]:p-0"
                    />
                  </Field>
                </div>
              </>
            ) : (
              <>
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
                <Field label="Tanggal">
                  <TextInput
                    type="date"
                    required
                    value={editTxDate}
                    onChange={(e) => setEditTxDate(e.target.value)}
                    className="block min-w-0 appearance-none text-left leading-normal [font-family:inherit] [&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0 [&::-webkit-datetime-edit]:leading-normal [&::-webkit-datetime-edit-fields-wrapper]:p-0"
                  />
                </Field>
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
                    {categories
                      .filter(
                        (c) =>
                          (editTxType === "income" ? c.kind === "income" : c.kind !== "income") ||
                          c.id === editTxCategoryId
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </Select>
                </Field>
              </>
            )}

            <div className="col-span-2 min-w-0">
              <Field label="Keterangan">
                <TextInput
                  placeholder="Keterangan transaksi..."
                  value={editTxNote}
                  onChange={(e) => setEditTxNote(e.target.value)}
                />
              </Field>
            </div>

            <div className="col-span-2 flex gap-2 pt-1">
              <Btn
                type="button"
                variant="ghost"
                className="h-10 flex-1 rounded-lg px-3 text-[14px]"
                onClick={() => setEditingTx(null)}
              >
                Batal
              </Btn>
              <Btn
                type="submit"
                className="h-10 flex-1 rounded-lg px-3 text-[14px]"
                disabled={savingTx}
              >
                {savingTx ? "Menyimpan..." : "Simpan Perubahan"}
              </Btn>
            </div>
          </form>
        </Sheet>
      )}

      {/* Sheet Hapus Transaksi */}
      {deletingTx && (
        <Sheet
          open={true}
          onClose={() => { if (!deletingTxBusy) setDeletingTx(null); }}
          title="Hapus Transaksi"
        >
          <div className="p-3 rounded-xl border border-destructive/30 bg-destructive/5 space-y-2">
            <p className="text-[13px] font-semibold text-ink">
              Hapus transaksi ini?
            </p>
            <p className="text-[12px] text-muted leading-relaxed">
              Tindakan ini tidak bisa dibatalkan. Catatan dan saldo dompet terkait akan disesuaikan otomatis.
            </p>
            <div className="flex gap-2 pt-2">
              <Btn
                type="button"
                variant="ghost"
                className="flex-1"
                disabled={deletingTxBusy}
                onClick={() => setDeletingTx(null)}
              >
                Batal
              </Btn>
              <Btn
                type="button"
                variant="primary"
                className="flex-1"
                disabled={deletingTxBusy}
                onClick={handleDeleteTransaction}
              >
                {deletingTxBusy ? "Menghapus..." : "Ya, Hapus"}
              </Btn>
            </div>
          </div>
        </Sheet>
      )}

                  {/* Sheet Kelola & Tambah Dompet */}
      {sheetMode === "dompet" && (
        <Sheet
          open={true}
          onClose={() => {
            setSheetMode("none");
            setShowAddWallet(false);
          }}
          title="Kelola Dompet & Rekening"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
          {/* Ubah div pembungkus utama menjadi flex col penuh */}
          <div className="flex flex-col h-[calc(100dvh-175px)] max-h-[calc(100dvh-175px)] min-h-0 space-y-4">
            <div className="flex items-center justify-between shrink-0">
              <span className="text-[12px] text-muted font-medium">Daftar Dompet Keluarga</span>
              <Btn
                variant="secondary"
                className="h-9 px-3 text-[12px]"
                onClick={() => setShowAddWallet(!showAddWallet)}
              >
                {showAddWallet ? "Tutup Form" : "+ Tambah Dompet"}
              </Btn>
            </div>

            {showAddWallet && (
              <form onSubmit={handleAddWallet} className="p-4 bg-sand/30 rounded-2xl border border-line space-y-3 shrink-0 overflow-y-auto max-h-[40vh]">
                <div className="text-[13px] font-semibold text-ink">Tambah Dompet Baru</div>
                <Field label="Nama Dompet / Bank">
                  <TextInput
                    placeholder="Contoh: BCA Utama, Gopay, Kas Tunai"
                    value={wName}
                    onChange={(e) => setWName(e.target.value)}
                    required
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Tipe Dompet">
                    <Select
                      value={wKind}
                      onChange={(e) => setWKind(e.target.value as any)}
                    >
                      <option value="bank">Bank</option>
                      <option value="ewallet">E-Wallet</option>
                      <option value="cash">Tunai / Kas</option>
                    </Select>
                  </Field>
                  <Field label="4 Digit Terakhir (Opsional)">
                    <TextInput
                      placeholder="Contoh: 8892"
                      value={wLast4}
                      onChange={(e) => setWLast4(e.target.value)}
                      maxLength={4}
                    />
                  </Field>
                </div>
                <Field label="Pemilik Dompet">
                  <Select
                    value={wOwner}
                    onChange={(e) => setWOwner(e.target.value)}
                  >
                    <option value="">Rekening Keluarga (Bersama)</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role === "parent" ? "Orang Tua" : "Anak"})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Warna Kartu">
                  <div className="grid grid-cols-7 gap-2 pt-1">
                    {WALLET_PALETTE.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setWColor(pal.id)}
                        className={`h-8 rounded-xl ${pal.bg} border-2 transition-transform active:scale-95 ${
                          wColor === pal.id ? "border-ink scale-105" : "border-transparent"
                        }`}
                        title={pal.label}
                      />
                    ))}
                  </div>
                </Field>
                <div className="flex gap-2 pt-2">
                  <Btn type="button" variant="ghost" className="flex-1" onClick={() => setShowAddWallet(false)}>
                    Batal
                  </Btn>
                  <Btn type="submit" disabled={busy} className="flex-1">
                    {busy ? "Menyimpan…" : "Simpan Dompet"}
                  </Btn>
                </div>
              </form>
            )}

            {/* Ganti max-h-[50vh] menjadi flex-1 min-h-0 overflow-y-auto */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-1 pb-4">
              {wallets.map((w) => {
                const bal = walletBalances.find((b) => b.id === w.id)?.balance ?? 0;
                return (
                  <div key={w.id} className="p-3 bg-surface border border-line rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: WALLET_PALETTE.find((p) => p.id === w.color)?.hex ?? w.color }}/>
                        <div>
                          <div className="text-[13px] font-semibold text-ink">{w.name}</div>
                          <div className="text-[11px] text-muted">{w.label || "Rekening bersama"}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[13px] font-bold text-ink">{rp(bal)}</div>
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingWalletColorId(editingWalletColorId === w.id ? null : w.id)}
                            className="text-[11px] text-terra hover:underline"
                          >
                            Ubah Warna
                          </button>
                          {me.role === "parent" && (
                            <button
                              type="button"
                              onClick={() => setWalletToDelete(w)}
                              className="text-muted hover:text-terra text-[11px]"
                              title="Hapus dompet"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {editingWalletColorId === w.id && (
                      <div className="pt-2 border-t border-line/60 space-y-1.5">
                        <span className="text-[11px] text-muted block">Pilih warna baru:</span>
                        <div className="grid grid-cols-7 gap-1.5">
                          {WALLET_PALETTE.map((pal) => (
                            <button
                              key={pal.id}
                              type="button"
                              onClick={() => handleUpdateWalletColor(w.id, pal.id)}
                              className={`h-7 rounded-lg ${pal.bg} border transition-transform active:scale-95 ${
                                w.color === pal.id ? "border-ink scale-105" : "border-transparent"
                              }`}
                              title={pal.label}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Sheet>
      )}

      {/* Sheet Konfirmasi Hapus Dompet */}
      {walletToDelete && (
        <Sheet
          open={true}
          onClose={() => { if (!deletingWallet) setWalletToDelete(null); }}
          title="Hapus Dompet"
        >
          <div className="p-4 rounded-2xl border border-destructive/30 bg-destructive/5 space-y-3">
            <p className="text-[13px] font-semibold text-ink">
              Hapus dompet &ldquo;{walletToDelete.name}&rdquo;?
            </p>
            <p className="text-[12px] text-muted leading-relaxed">
              Tindakan ini tidak bisa dibatalkan. Riwayat transaksi lama tetap tersimpan, namun dompet tidak akan muncul lagi di pencatatan baru.
            </p>
            <div className="flex gap-2 pt-2">
              <Btn
                type="button"
                variant="ghost"
                className="flex-1"
                disabled={deletingWallet}
                onClick={() => setWalletToDelete(null)}
              >
                Batal
              </Btn>
              <Btn
                type="button"
                variant="primary"
                className="flex-1"
                disabled={deletingWallet}
                onClick={handleDeleteWallet}
              >
                {deletingWallet ? "Menghapus…" : "Ya, Hapus"}
              </Btn>
            </div>
          </div>
        </Sheet>
      )}

            {/* Sheet Kelola Anggaran & Batas Kategori */}
      {sheetMode === "budget" && (
        <Sheet
          open={true}
          onClose={() => {
            setSheetMode("none");
            setEditCatId(null);
          }}
          title="Anggaran Kategori Bulanan"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
          {/* Ubah div pembungkus utama menjadi flex col penuh */}
          <div className="flex flex-col h-[calc(100dvh-175px)] max-h-[calc(100dvh-175px)] min-h-0 space-y-4">
            <div className="bg-sand/30 p-3.5 rounded-2xl border border-line flex items-center justify-between shrink-0">
              <div>
                <span className="text-[11px] text-muted block">Total Anggaran Dialokasikan</span>
                <span className="text-[15px] font-bold text-ink">{rp(totalBudgeted)}</span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-muted block">Total Terpakai</span>
                <span className="text-[15px] font-bold text-ink">{rp(totalSpentInBudget)}</span>
              </div>
            </div>

            {editCatId ? (
              <form onSubmit={handleSaveBudget} className="p-4 bg-sand/40 rounded-2xl border border-line space-y-3 shrink-0">
                <div className="text-[13px] font-semibold text-ink">Ubah Batas Anggaran Kategori</div>
                <Field label="Nama Kategori">
                  <TextInput
                    value={editCatName}
                    onChange={(e) => setEditCatName(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Limit Anggaran Bulanan (Rp)">
                  <TextInput
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 1.500.000 (0 jika tanpa limit)"
                    value={editBudgetAmount}
                    onChange={(e) => setEditBudgetAmount(fmtAmountInput(e.target.value))}
                  />
                </Field>
                <div className="flex gap-2 pt-2">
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
              <div className="flex items-center justify-between shrink-0">
                <span className="text-[12px] text-muted font-medium">Batas Anggaran per Kategori</span>
                <span className="text-[11px] text-muted">Klik kategori untuk ubah limit</span>
              </div>
            )}

            {/* Ganti max-h-[48vh] menjadi flex-1 min-h-0 overflow-y-auto */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2.5 pr-1 pb-4">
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
