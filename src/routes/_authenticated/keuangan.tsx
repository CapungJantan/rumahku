import { createFileRoute, Link } from "@tanstack/react-router";
import { debtsQuery, debtTotals } from "@/lib/debts";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, transactionHistoryQuery } from "@/lib/finance.functions";
import { CatatSheet, TransferSheet } from "@/components/app/finance-sheets";
import { CustomKeyboard } from "@/components/app/custom-keyboard";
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
  { id: "sage", bg: "bg-[#6A8D73]", hex: "#6A8D73", label: "Hijau Sage" },
  { id: "blue", bg: "bg-[#3D5A80]", hex: "#3D5A80", label: "Biru Laut" },
  { id: "rose", bg: "bg-[#9B4A5A]", hex: "#9B4A5A", label: "Merah Mawar" },
  { id: "purple", bg: "bg-[#6D597A]", hex: "#6D597A", label: "Ungu Terong" },
  { id: "orange", bg: "bg-[#D97736]", hex: "#D97736", label: "Oranye Bata" },
];

function groupTransactionsByDate(transactions: Tx[]) {
  const groups: { [key: string]: Tx[] } = {};
  transactions.forEach((tx) => {
    const d = tx.date || toISODate(new Date(tx.created_at));
    if (!groups[d]) groups[d] = [];
    groups[d].push(tx);
  });
  return Object.keys(groups)
    .sort((a, b) => b.localeCompare(a))
    .map((date) => ({ date, items: groups[date] ?? [] }));
}

export const Route = createFileRoute("/_authenticated/keuangan")({
  head: () => ({
    meta: [
      { title: "Keuangan — Rumahku" },
      { name: "description", content: "Kelola dompet bersama, anggaran bulanan, dan riwayat transaksi keluarga." },
      { property: "og:title", content: "Keuangan — Rumahku" },
      { property: "og:description", content: "Kelola dompet bersama, anggaran bulanan, dan riwayat transaksi keluarga." },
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

  // State keyboard kustom & spotlight input
  const [activeKbField, setActiveKbField] = useState<string | null>(null);

  useEffect(() => {
    setActiveKbField(null);
  }, [sheetMode]);

  useEffect(() => {
    if (!activeKbField) return;
    const el = document.querySelector(`[data-kb-field="${activeKbField}"]`);
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    }
  }, [activeKbField]);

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
  const { data: historyData, isFetching: isFetchingHistory } = useQuery({
    ...transactionHistoryQuery({
      period,
      startDate,
      endDate,
      type: filterTxType,
      categoryId: filterCategory,
      walletId: filterWalletId,
      search: historySearch,
      page: historyPage,
    }),
    enabled: sheetMode === "transaksi" && !invalidRange,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setHistorySearch(searchTx);
      setHistoryPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTx]);

  useEffect(() => {
    setHistoryPage(0);
  }, [period, startDate, endDate, filterTxType, filterCategory, filterWalletId]);

  // States untuk Tambah Dompet
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [wName, setWName] = useState("");
  const [wKind, setWKind] = useState<"bank" | "ewallet" | "cash">("bank");
  const [wColor, setWColor] = useState("ink");
  const [wOwner, setWOwner] = useState("");
  const [wLast4, setWLast4] = useState("");

  // States untuk Edit Batas Anggaran Kategori
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editBudgetAmount, setEditBudgetAmount] = useState("");

  // States untuk Edit Transaksi yang dipilih dari daftar
  const [editingTx, setEditingTx] = useState<Tx | null>(null);
  const [editTxType, setEditTxType] = useState<"expense" | "income" | "transfer">("expense");
  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxFee, setEditTxFee] = useState("");
  const [editTxDate, setEditTxDate] = useState("");
  const [editTxWalletId, setEditTxWalletId] = useState("");
  const [editTxToWalletId, setEditTxToWalletId] = useState("");
  const [editTxCategoryId, setEditTxCategoryId] = useState("");
  const [editTxNote, setEditTxNote] = useState("");
  const [savingTx, setSavingTx] = useState(false);
  const [deletingTx, setDeletingTx] = useState(false);

  const { me, family, wallets, categories, transactions, members, budgetMonth, isParent } = data;
  const debtsResult = useSuspenseQuery(debtsQuery());
  const debts = debtsResult.data.debts;

  const debtSummary = useMemo(() => debtTotals(debts), [debts]);

  const sortedCategories = useMemo(() => {
    return [...categories].sort((a, b) => a.name.localeCompare(b.name));
  }, [categories]);

  const walletBalances = useMemo(() => {
    const balances = wallets.map((w) => ({ id: w.id, balance: 0 }));
    transactions.forEach((tx) => {
      const amt = Number(tx.amount || 0);
      const fee = Number(tx.fee || 0);
      if (tx.type === "income") {
        const wb = balances.find((b) => b.id === tx.wallet_id);
        if (wb) wb.balance += amt;
      } else if (tx.type === "expense") {
        const wb = balances.find((b) => b.id === tx.wallet_id);
        if (wb) wb.balance -= amt;
      } else if (tx.type === "transfer") {
        const fromWb = balances.find((b) => b.id === tx.wallet_id);
        if (fromWb) fromWb.balance -= amt + fee;
        if (tx.to_wallet_id) {
          const toWb = balances.find((b) => b.id === tx.to_wallet_id);
          if (toWb) toWb.balance += amt;
        }
      }
    });
    return balances;
  }, [wallets, transactions]);

  const totalAssets = useMemo(() => {
    return walletBalances.reduce((acc, wb) => acc + wb.balance, 0);
  }, [walletBalances]);

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const currentMonthTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const d = tx.date || toISODate(new Date(tx.created_at));
      return d.startsWith(currentMonthPrefix);
    });
  }, [transactions, currentMonthPrefix]);

  const monthlyTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    currentMonthTransactions.forEach((tx) => {
      const amt = Number(tx.amount || 0);
      const fee = Number(tx.fee || 0);
      if (tx.type === "income") income += amt;
      else if (tx.type === "expense") expense += amt;
      else if (tx.type === "transfer") expense += fee;
    });
    return { income, expense };
  }, [currentMonthTransactions]);

  const categorySpending = useMemo(() => {
    const map: { [catId: string]: number } = {};
    currentMonthTransactions.forEach((tx) => {
      if (tx.type === "expense" && tx.category_id) {
        map[tx.category_id] = (map[tx.category_id] || 0) + Number(tx.amount || 0);
      }
    });
    return map;
  }, [currentMonthTransactions]);

  const totalBudget = useMemo(() => {
    return categories.reduce((acc, c) => acc + (Number(c.budget_monthly) || 0), 0);
  }, [categories]);

  const openEditTx = (tx: Tx) => {
    setEditingTx(tx);
    setEditTxType(tx.type as any);
    setEditTxAmount(fmtAmountInput(String(tx.amount)));
    setEditTxFee(fmtAmountInput(String(tx.fee || 0)));
    setEditTxDate(tx.date || toISODate(new Date(tx.created_at)));
    setEditTxWalletId(tx.wallet_id || "");
    setEditTxToWalletId(tx.to_wallet_id || "");
    setEditTxCategoryId(tx.category_id || "");
    setEditTxNote(tx.note || "");
  };

  const handleDeleteTx = async (txId: string) => {
    if (!confirm("Hapus transaksi ini? Saldo dompet terkait akan disesuaikan kembali.")) return;
    setDeletingTx(true);
    try {
      const { error } = await supabase.from("transactions").delete().eq("id", txId).eq("family_id", me.family_id);
      if (error) throw error;
      toast.success("Transaksi berhasil dihapus");
      setEditingTx(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["keuangan"] }),
        qc.invalidateQueries({ queryKey: ["beranda"] }),
      ]);
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus transaksi");
    } finally {
      setDeletingTx(false);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    const amount = parseAmount(editTxAmount);
    if (!amount || amount <= 0) {
      toast.error("Nominal transaksi harus lebih dari 0");
      return;
    }

    if (editTxType === "transfer") {
      if (!editTxWalletId || !editTxToWalletId) {
        toast.error("Pilih dompet asal dan dompet tujuan");
        return;
      }
      if (editTxWalletId === editTxToWalletId) {
        toast.error("Dompet asal dan tujuan tidak boleh sama");
        return;
      }
    } else {
      if (!editTxWalletId) {
        toast.error("Pilih dompet untuk transaksi ini");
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

      toast.success("Transaksi berhasil diperbarui");
      setEditingTx(null);
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui transaksi");
    } finally {
      setSavingTx(false);
    }
  };

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;

    setBusy(true);
    try {
      const { error } = await supabase.from("wallets").insert({
        family_id: me.family_id,
        name: wName.trim(),
        kind: wKind,
        color: wColor,
        owner_member_id: wOwner || me.id,
        last4: wLast4.trim() || null,
        is_active: true,
      });

      if (error) throw error;

      toast.success("Dompet baru berhasil ditambahkan!");
      setWName("");
      setWLast4("");
      setShowAddWallet(false);
      await qc.invalidateQueries({ queryKey: ["keuangan"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambahkan dompet");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateWalletColor = async (walletId: string, nextColor: string) => {
    try {
      const { error } = await supabase
        .from("wallets")
        .update({ color: nextColor })
        .eq("id", walletId)
        .eq("family_id", me.family_id);

      if (error) throw error;
      toast.success("Warna dompet berhasil diubah");
      setEditingWalletColorId(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["keuangan"] }),
        qc.invalidateQueries({ queryKey: ["beranda"] }),
      ]);
    } catch (err: any) {
      toast.error(err.message || "Gagal mengubah warna dompet");
    }
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCatId) return;

    const amount = parseAmount(editBudgetAmount);
    setBusy(true);
    try {
      const { error } = await supabase
        .from("categories")
        .update({
          name: editCatName.trim(),
          budget_monthly: amount,
        })
        .eq("id", editCatId)
        .eq("family_id", me.family_id);

      if (error) throw error;

      toast.success("Anggaran kategori berhasil disimpan");
      setEditCatId(null);
      await qc.invalidateQueries({ queryKey: ["keuangan"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan anggaran");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteWallet = async () => {
    if (!walletToDelete) return;
    setDeletingWallet(true);
    try {
      const result = await deleteWallet({ walletId: walletToDelete.id, familyId: me.family_id });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setWalletToDelete(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["keuangan"] }),
        qc.invalidateQueries({ queryKey: ["beranda"] }),
      ]);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus dompet");
    } finally {
      setDeletingWallet(false);
    }
  };

  return (
    <div className="space-y-4">
      <Screen
        title="Keuangan Keluarga"
        subtitle={`Keluarga ${family.name}`}
        action={
          <div className="flex items-center gap-1.5">
            <Btn
              variant="secondary"
              className="!h-9 !px-3 !text-xs !rounded-full"
              onClick={() => setSheetMode("transfer")}
            >
              Transfer
            </Btn>
            <Btn
              className="!h-9 !px-3 !text-xs !rounded-full !bg-terra !text-white shadow-xs"
              onClick={() => setSheetMode("catat")}
            >
              + Catat
            </Btn>
          </div>
        }
      >
        {/* Ringkasan Saldo & Arus Kas Bulan Ini */}
        <Card className="p-4 bg-gradient-to-br from-surface to-sand/40 border-line shadow-xs">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold text-muted uppercase tracking-wider">Total Saldo Terkumpul</div>
              <div className="text-[26px] font-bold text-ink tracking-tight mt-0.5">{rp(totalAssets)}</div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-sand/80 text-muted">
                Bulan Ini
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3.5 border-t border-line/60">
            <div className="p-2.5 bg-sage/10 rounded-xl border border-sage/20">
              <div className="text-[10px] font-medium text-sage">Pemasukan</div>
              <div className="text-[15px] font-bold text-sage mt-0.5">+{rpShort(monthlyTotals.income)}</div>
            </div>
            <div className="p-2.5 bg-terra/10 rounded-xl border border-terra/20">
              <div className="text-[10px] font-medium text-terra">Pengeluaran</div>
              <div className="text-[15px] font-bold text-terra mt-0.5">-{rpShort(monthlyTotals.expense)}</div>
            </div>
          </div>
        </Card>

        {/* Ringkasan Utang / Piutang Keluarga */}
        {(debtSummary.totalOwedToUs > 0 || debtSummary.totalWeOwe > 0) && (
          <Link to="/utang" className="block active:scale-[0.99] transition-transform">
            <Card className="p-3.5 bg-surface border-line hover:border-terra/40 transition-colors flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-sand flex items-center justify-center text-[13px]">
                  🤝
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-ink">Utang & Piutang Keluarga</div>
                  <div className="text-[11px] text-muted flex items-center gap-2 mt-0.5">
                    {debtSummary.totalWeOwe > 0 && (
                      <span className="text-terra font-medium">Harus dibayar: {rpShort(debtSummary.totalWeOwe)}</span>
                    )}
                    {debtSummary.totalWeOwe > 0 && debtSummary.totalOwedToUs > 0 && <span>•</span>}
                    {debtSummary.totalOwedToUs > 0 && (
                      <span className="text-sage font-medium">Akan diterima: {rpShort(debtSummary.totalOwedToUs)}</span>
                    )}
                  </div>
                </div>
              </div>
              <span className="text-[12px] text-muted font-medium">Lihat ›</span>
            </Card>
          </Link>
        )}

        {/* Daftar Dompet & Rekening (Carousel Horizontal) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <SectionTitle>Dompet & Rekening</SectionTitle>
            <button
              type="button"
              onClick={() => setSheetMode("dompet")}
              className="text-[12px] font-medium text-terra hover:underline"
            >
              Kelola
            </button>
          </div>

          <WalletCarousel
            wallets={wallets}
            walletBalances={walletBalances}
            members={members}
            onManage={() => setSheetMode("dompet")}
          />
        </div>

        {/* Progress Anggaran Bulan Ini */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <SectionTitle>Batas Anggaran Bulan Ini</SectionTitle>
            <button
              type="button"
              onClick={() => setSheetMode("budget")}
              className="text-[12px] font-medium text-terra hover:underline"
            >
              Ubah Limit
            </button>
          </div>

          <Card className="p-4 space-y-3 bg-surface border-line">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[12px] text-muted font-medium">Terpakai dari Total Batas</span>
                <div className="text-[16px] font-bold text-ink mt-0.5">
                  {rp(monthlyTotals.expense)} <span className="text-[12px] font-normal text-muted">/ {rp(totalBudget)}</span>
                </div>
              </div>
              <div className="text-right">
                <span className={`text-[12px] font-bold ${monthlyTotals.expense > totalBudget && totalBudget > 0 ? "text-destructive" : "text-ink"}`}>
                  {totalBudget > 0 ? Math.round((monthlyTotals.expense / totalBudget) * 100) : 0}%
                </span>
              </div>
            </div>

            <ProgressBar
              value={monthlyTotals.expense}
              max={totalBudget || 1}
              color={monthlyTotals.expense > totalBudget && totalBudget > 0 ? "terra" : "sage"}
            />

            <div className="pt-2 border-t border-line/60 grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-muted">Sisa Kuota:</span>{" "}
                <span className="font-semibold text-ink">
                  {totalBudget > monthlyTotals.expense ? rp(totalBudget - monthlyTotals.expense) : "Habis"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-muted">Kategori Terisi:</span>{" "}
                <span className="font-semibold text-ink">
                  {categories.filter((c) => Number(c.budget_monthly) > 0).length} dari {categories.length}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Riwayat Transaksi Terakhir */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <SectionTitle>Riwayat Transaksi</SectionTitle>
            <button
              type="button"
              onClick={() => setSheetMode("transaksi")}
              className="text-[12px] font-medium text-terra hover:underline"
            >
              Lihat Semua ({transactions.length})
            </button>
          </div>

          {transactions.length === 0 ? (
            <Card className="p-8 text-center bg-surface border-dashed border-line">
              <div className="w-10 h-10 rounded-full bg-sand mx-auto flex items-center justify-center text-[18px]">
                📝
              </div>
              <p className="text-[13px] font-semibold text-ink mt-2">Belum Ada Transaksi</p>
              <p className="text-[11px] text-muted mt-0.5 max-w-[220px] mx-auto">
                Catat pengeluaran harian atau pemasukan keluarga agar arus kas tercatat rapi.
              </p>
              <Btn
                className="mt-3.5 !h-8 !px-4 !text-xs !rounded-full !bg-terra !text-white shadow-xs"
                onClick={() => setSheetMode("catat")}
              >
                + Catat Sekarang
              </Btn>
            </Card>
          ) : (
            <Card className="divide-y divide-line/60 bg-surface border-line overflow-hidden">
              {transactions.slice(0, 5).map((tx) => {
                const w = wallets.find((item) => item.id === tx.wallet_id);
                const toW = tx.to_wallet_id ? wallets.find((item) => item.id === tx.to_wallet_id) : null;
                const cat = categories.find((item) => item.id === tx.category_id);
                const member = members.find((item) => item.id === tx.member_id);

                const isExp = tx.type === "expense";
                const isInc = tx.type === "income";
                const isTrf = tx.type === "transfer";

                return (
                  <TransactionSpotlight
                    key={tx.id}
                    className="p-3 flex items-center justify-between transition-colors text-left"
                    label={tx.note || cat?.name || (isTrf ? "Transfer" : "Transaksi")}
                    onEdit={() => openEditTx(tx)}
                    onDelete={() => handleDeleteTx(tx.id)}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-[14px] shrink-0 ${
                          isExp ? "bg-terra/10 text-terra" : isInc ? "bg-sage/15 text-sage" : "bg-sand text-ink"
                        }`}
                      >
                        {isExp ? "↗" : isInc ? "↙" : "⇄"}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-ink truncate">
                          {isTrf ? (
                            <span>Transfer: {w?.name} → {toW?.name || "Dompet Lain"}</span>
                          ) : (
                            tx.note || cat?.name || "Tanpa Keterangan"
                          )}
                        </div>
                        <div className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5 truncate">
                          <span>{shortDate(tx.date || tx.created_at)}</span>
                          <span>•</span>
                          <span className="truncate">{w?.name}</span>
                          {cat && !isTrf && (
                            <>
                              <span>•</span>
                              <span className="truncate">{cat.name}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 pl-2">
                      <div
                        className={`text-[13px] font-bold ${
                          isExp ? "text-terra" : isInc ? "text-sage" : "text-ink"
                        }`}
                      >
                        {isExp ? `-${rp(tx.amount)}` : isInc ? `+${rp(tx.amount)}` : rp(tx.amount)}
                      </div>
                      {member && (
                        <div className="text-[10px] text-muted truncate max-w-[80px]">
                          {member.name}
                        </div>
                      )}
                    </div>
                  </TransactionSpotlight>
                );
              })}

              {transactions.length > 5 && (
                <button
                  type="button"
                  onClick={() => setSheetMode("transaksi")}
                  className="w-full py-2.5 text-center text-[12px] font-medium text-muted hover:text-ink transition-colors block"
                >
                  Tampilkan Transaksi Lainnya ({transactions.length - 5}) ›
                </button>
              )}
            </Card>
          )}
        </div>

        {/* Pembagian Kategori Pengeluaran Bulan Ini */}
        {Object.keys(categorySpending).length > 0 && (
          <div className="space-y-2">
            <SectionTitle>Rincian Pengeluaran per Kategori</SectionTitle>
            <Card className="p-4 bg-surface border-line space-y-3">
              <div className="space-y-2.5">
                {Object.entries(categorySpending)
                  .sort((a, b) => b[1] - a[1])
                  .map(([catId, spent]) => {
                    const cat = categories.find((c) => c.id === catId);
                    const bLimit = Number(cat?.budget_monthly) || 0;
                    const pctOfLimit = bLimit > 0 ? Math.round((spent / bLimit) * 100) : null;

                    return (
                      <div key={catId} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-ink truncate pr-2">{cat?.name || "Lainnya"}</span>
                          <span className="font-semibold text-ink shrink-0">
                            {rp(spent)}{" "}
                            {bLimit > 0 && (
                              <span className="text-[10px] font-normal text-muted">/ {rpShort(bLimit)}</span>
                            )}
                          </span>
                        </div>
                        {bLimit > 0 && (
                          <ProgressBar
                            value={spent}
                            max={bLimit}
                            color={spent > bLimit ? "terra" : "sage"}
                          />
                        )}
                      </div>
                    );
                  })}
              </div>
            </Card>
          </div>
        )}

        {/* Visualisasi Arus Kas 6 Bulan Terakhir */}
        {transactions.length > 0 && (
          <div className="space-y-2 pb-2">
            <SectionTitle>Tren Arus Kas 6 Bulan</SectionTitle>
            <Card className="p-4 bg-surface border-line space-y-3">
              <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2 px-1">
                {Array.from({ length: 6 }).map((_, i) => {
                  const d = new Date();
                  d.setMonth(d.getMonth() - (5 - i));
                  const mPrefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                  const label = d.toLocaleDateString("id-ID", { month: "short" });

                  let mInc = 0;
                  let mExp = 0;
                  transactions.forEach((tx) => {
                    const txDate = tx.date || toISODate(new Date(tx.created_at));
                    if (txDate.startsWith(mPrefix)) {
                      if (tx.type === "income") mInc += Number(tx.amount || 0);
                      else if (tx.type === "expense") mExp += Number(tx.amount || 0);
                    }
                  });

                  const maxVal = Math.max(mInc, mExp, 1);
                  const incH = Math.min(100, Math.round((mInc / maxVal) * 80));
                  const expH = Math.min(100, Math.round((mExp / maxVal) * 80));

                  return (
                    <div key={mPrefix} className="flex flex-col items-center h-full justify-end gap-1">
                      <div className="flex items-end gap-1 w-full justify-center h-20">
                        <div
                          className="w-2 bg-sage/80 rounded-t-sm transition-all"
                          style={{ height: `${Math.max(incH, 4)}%` }}
                          title={`Masuk: ${rp(mInc)}`}
                        />
                        <div
                          className="w-2 bg-terra/80 rounded-t-sm transition-all"
                          style={{ height: `${Math.max(expH, 4)}%` }}
                          title={`Keluar: ${rp(mExp)}`}
                        />
                      </div>
                      <span className="text-[10px] text-muted font-medium">{label}</span>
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
      {sheetMode === "catat" && (
        <CatatSheet
          onClose={() => setSheetMode("none")}
          wallets={wallets}
          categories={categories}
          me={me}
          walletBalances={walletBalances}
        />
      )}

      {/* Sheet Transfer Antar Dompet */}
      {sheetMode === "transfer" && (
        <TransferSheet
          onClose={() => setSheetMode("none")}
          wallets={wallets}
          me={me}
          walletBalances={walletBalances}
        />
      )}

      {/* Sheet Riwayat Lengkap Transaksi */}
      {sheetMode === "transaksi" && (
        <Sheet
          open={true}
          onClose={() => setSheetMode("none")}
          title="Riwayat Transaksi"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
          <div className="flex flex-col h-[calc(100dvh-175px)] max-h-[calc(100dvh-175px)] min-h-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2 py-1 shrink-0">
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

            {invalidRange && <p role="alert" className="text-xs text-terra py-1 shrink-0">Pilih tanggal awal dan akhir yang valid.</p>}
            
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-1 pb-4">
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

              {history.isFetching && <p className="text-muted text-sm py-2" role="status">Memuat transaksi…</p>}
              {history.isError && (
                <div role="alert" className="text-terra text-sm py-2">
                  Riwayat belum tersedia. <Btn variant="ghost" onClick={() => history.refetch()}>Coba lagi</Btn>
                </div>
              )}
              {!history.isFetching && !history.isError && filteredTransactions.length === 0 && (
                <div className="p-8 text-center text-muted text-[13px]">
                  Tidak ada transaksi yang cocok.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/60 shrink-0">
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
          onClose={() => { if (!savingTx) { setEditingTx(null); setActiveKbField(null); } }}
          title="Edit Transaksi"
          className="!pb-4 [&_h2]:!text-[20px]"
        >
          <form
            onSubmit={handleSaveTransaction}
            className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 pb-24 [&>label]:min-w-0 [&_label]:space-y-1 [&_label>span]:text-[12px] [&_input]:h-10 [&_input]:rounded-lg [&_input]:px-3 [&_input]:text-base [&_select]:h-10 [&_select]:rounded-lg [&_select]:pl-3 [&_select]:pr-8 [&_select]:text-base [&_select]:truncate"
          >
            {editTxType === "transfer" ? (
              <>
                <Field label="Nominal Transfer (Rp)">
                  <TextInput
                    required
                    readOnly
                    inputMode="none"
                    data-kb-field="edit_amount"
                    placeholder="0"
                    value={editTxAmount}
                    onClick={() => setActiveKbField("edit_amount")}
                    onChange={() => {}}
                    className={`cursor-pointer transition-all ${
                      activeKbField === "edit_amount" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                    }`}
                  />
                </Field>
                <Field label="Biaya Admin (Rp)">
                  <TextInput
                    readOnly
                    inputMode="none"
                    data-kb-field="edit_fee"
                    placeholder="0"
                    value={editTxFee}
                    onClick={() => setActiveKbField("edit_fee")}
                    onChange={() => {}}
                    className={`cursor-pointer transition-all ${
                      activeKbField === "edit_fee" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                    }`}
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
                    readOnly
                    inputMode="none"
                    data-kb-field="edit_amount"
                    placeholder="0"
                    value={editTxAmount}
                    onClick={() => setActiveKbField("edit_amount")}
                    onChange={() => {}}
                    className={`cursor-pointer transition-all ${
                      activeKbField === "edit_amount" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                    }`}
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
                  readOnly
                  inputMode="none"
                  data-kb-field="edit_note"
                  placeholder="Keterangan transaksi..."
                  value={editTxNote}
                  onClick={() => setActiveKbField("edit_note")}
                  onChange={() => {}}
                  className={`cursor-pointer transition-all ${
                    activeKbField === "edit_note" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                  }`}
                />
              </Field>
            </div>

            <div className="col-span-2 flex gap-2 pt-1">
              <Btn
                type="button"
                variant="ghost"
                className="h-10 flex-1 rounded-lg px-3 text-[14px]"
                onClick={() => { setEditingTx(null); setActiveKbField(null); }}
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
            setActiveKbField(null);
          }}
          title="Kelola Dompet & Rekening"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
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
              <form onSubmit={handleAddWallet} className="p-4 bg-sand/30 rounded-2xl border border-line space-y-3 shrink-0">
                <div className="text-[13px] font-semibold text-ink">Tambah Dompet Baru</div>
                <Field label="Nama Dompet / Bank">
                  <TextInput
                    readOnly
                    inputMode="none"
                    data-kb-field="w_name"
                    placeholder="Contoh: BCA Utama, Gopay, Kas Tunai"
                    value={wName}
                    onClick={() => setActiveKbField("w_name")}
                    onChange={() => {}}
                    required
                    className={`cursor-pointer transition-all ${
                      activeKbField === "w_name" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                    }`}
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
                      readOnly
                      inputMode="none"
                      data-kb-field="w_last4"
                      placeholder="Contoh: 8892"
                      value={wLast4}
                      onClick={() => setActiveKbField("w_last4")}
                      onChange={() => {}}
                      maxLength={4}
                      className={`cursor-pointer transition-all ${
                        activeKbField === "w_last4" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                      }`}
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
            setActiveKbField(null);
          }}
          title="Anggaran Kategori Bulanan"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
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
                    readOnly
                    inputMode="none"
                    data-kb-field="b_name"
                    value={editCatName}
                    onClick={() => setActiveKbField("b_name")}
                    onChange={() => {}}
                    required
                    className={`cursor-pointer transition-all ${
                      activeKbField === "b_name" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                    }`}
                  />
                </Field>
                <Field label="Limit Anggaran Bulanan (Rp)">
                  <TextInput
                    readOnly
                    inputMode="none"
                    data-kb-field="b_amount"
                    placeholder="Contoh: 1.500.000 (0 jika tanpa limit)"
                    value={editBudgetAmount}
                    onClick={() => setActiveKbField("b_amount")}
                    onChange={() => {}}
                    className={`cursor-pointer transition-all ${
                      activeKbField === "b_amount" ? "ring-2 ring-terra border-terra bg-sand/30 shadow-md" : ""
                    }`}
                  />
                </Field>
                <div className="flex gap-2 pt-2">
                  <Btn
                    type="button"
                    variant="ghost"
                    onClick={() => { setEditCatId(null); setActiveKbField(null); }}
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

      {/* Kontroler Custom Keyboard */}
      <CustomKeyboard
        open={Boolean(activeKbField)}
        mode={
          activeKbField === "edit_amount" ||
          activeKbField === "edit_fee" ||
          activeKbField === "w_last4" ||
          activeKbField === "b_amount"
            ? "numeric"
            : "text"
        }
        isCurrency={
          activeKbField === "edit_amount" ||
          activeKbField === "edit_fee" ||
          activeKbField === "b_amount"
        }
        title={
          activeKbField === "edit_amount"
            ? "Nominal Transaksi"
            : activeKbField === "edit_fee"
            ? "Biaya Admin"
            : activeKbField === "edit_note"
            ? "Keterangan Transaksi"
            : activeKbField === "w_name"
            ? "Nama Dompet"
            : activeKbField === "w_last4"
            ? "4 Digit Terakhir"
            : activeKbField === "b_name"
            ? "Nama Kategori"
            : activeKbField === "b_amount"
            ? "Limit Anggaran"
            : undefined
        }
        value={
          activeKbField === "edit_amount"
            ? editTxAmount
            : activeKbField === "edit_fee"
            ? editTxFee
            : activeKbField === "edit_note"
            ? editTxNote
            : activeKbField === "w_name"
            ? wName
            : activeKbField === "w_last4"
            ? wLast4
            : activeKbField === "b_name"
            ? editCatName
            : activeKbField === "b_amount"
            ? editBudgetAmount
            : ""
        }
        onChange={(val) => {
          if (activeKbField === "edit_amount") setEditTxAmount(val);
          else if (activeKbField === "edit_fee") setEditTxFee(val);
          else if (activeKbField === "edit_note") setEditTxNote(val);
          else if (activeKbField === "w_name") setWName(val);
          else if (activeKbField === "w_last4") setWLast4(val.slice(0, 4));
          else if (activeKbField === "b_name") setEditCatName(val);
          else if (activeKbField === "b_amount") setEditBudgetAmount(val);
        }}
        onClose={() => setActiveKbField(null)}
      />
    </div>
  );
}
