import { createFileRoute, Link } from "@tanstack/react-router";
import { debtsQuery, debtTotals } from "@/lib/debts";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, transactionHistoryQuery } from "@/lib/finance.functions";
import { CatatSheet, TransferSheet } from "@/components/app/finance-sheets";
import { CustomKeyboard, type KeyboardMode } from "@/components/app/custom-keyboard";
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

  // States untuk riwayat transaksi
  const [historyPage, setHistoryPage] = useState(1);
  const [filterTxType, setFilterTxType] = useState<"all" | "income" | "expense" | "transfer">("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterWalletId, setFilterWalletId] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [searchTx, setSearchTx] = useState("");
  const [historySearch, setHistorySearch] = useState("");

  const range = { startDate, endDate };
  const invalidRange = Boolean(startDate && endDate && startDate > endDate);

  useEffect(() => {
    const timer = setTimeout(() => {
      setHistorySearch(searchTx.trim());
      setHistoryPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTx]);

  const historyFilters = { page: historyPage, type: filterTxType, ...range, categoryId: filterCategory, walletId: filterWalletId, search: historySearch };
  const history = useQuery({
    ...transactionHistoryQuery(historyFilters),
    enabled: sheetMode === "transaksi",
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

  // States untuk Edit & Hapus Transaksi
  const [editingTx, setEditingTx] = useState<Tx | null>(null);
  const [txToDelete, setTxToDelete] = useState<Tx | null>(null);
  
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

  // States dan helper Custom Keyboard
  const [activeKbField, setActiveKbField] = useState<string | null>(null);
  const [kbConfig, setKbConfig] = useState<{
    open: boolean;
    mode: KeyboardMode;
    title: string;
    isCurrency: boolean;
    value: string;
    onChange: (v: string) => void;
  }>({
    open: false,
    mode: "text",
    title: "",
    isCurrency: false,
    value: "",
    onChange: () => {},
  });

  const openKb = (
    fieldId: string,
    mode: KeyboardMode,
    title: string,
    isCurrency: boolean,
    value: string,
    onChange: (v: string) => void,
    targetEl?: HTMLElement | null
  ) => {
    setActiveKbField(fieldId);
    setKbConfig({ open: true, mode, title, isCurrency, value, onChange });
    if (targetEl) {
      setTimeout(() => {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    }
  };

  const closeKb = () => {
    setActiveKbField(null);
    setKbConfig((prev) => ({ ...prev, open: false }));
  };
  
  const { data: debtList = [] } = useQuery(debtsQuery());
  const debtSum = useMemo(() => debtTotals(debtList), [debtList]);
  if (!data) return null;
  const { wallets, categories, bills, transactions, me, members, walletBalances, incomeMonth, expenseMonth, categoryBudgets, monthlyChart } = data;

  // 1. Perhitungan Saldo per Dompet & Kas Bebas
  const totalKas = useMemo(() => {
    return walletBalances.reduce((sum, w) => sum + w.balance, 0);
  }, [walletBalances]);

  // 2. Tagihan Belum Dibayar
  const unpaidBills = useMemo(() => {
    return bills.filter((b) => !b.paid);
  }, [bills]);

  const totalTagihan = useMemo(() => {
    return unpaidBills.reduce((sum, b) => sum + b.amount, 0);
  }, [unpaidBills]);

  // 3. Kekayaan Bersih
  const netWorth = totalKas - totalTagihan;

  // 4. Ringkasan Kategori Anggaran
  const totalBudgeted = useMemo(() => {
    return categoryBudgets.reduce((sum, c) => sum + c.budget, 0);
  }, [categoryBudgets]);

  const totalSpentInBudget = useMemo(() => {
    return categoryBudgets.reduce((sum, c) => sum + c.spent, 0);
  }, [categoryBudgets]);

  const overBudgetCategories = useMemo(() => {
    return categoryBudgets.filter((c) => c.status.over);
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
      toast.success("Dompet berhasil ditambahkan!");
      setWName("");
      setWLast4("");
      setWColor("terra");
      setWOwner("");
      setShowAddWallet(false);
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["home"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambah dompet");
    } finally {
      setBusy(false);
    }
  }

  // Hapus Dompet
  async function handleDeleteWallet() {
    if (!walletToDelete) return;
    setDeletingWallet(true);
    try {
      await deleteWallet(walletToDelete.id);
      toast.success(`Dompet "${walletToDelete.name}" berhasil dihapus.`);
      setWalletToDelete(null);
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["home"] });
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus dompet.");
    } finally {
      setDeletingWallet(false);
    }
  }

  // Ubah Warna Dompet
  async function handleUpdateWalletColor(walletId: string, newColor: string) {
    try {
      const { error } = await supabase
        .from("wallets")
        .update({ color: newColor })
        .eq("id", walletId);
      if (error) throw error;
      toast.success("Warna dompet diperbarui!");
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["home"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengubah warna dompet");
    }
  }

  // Ubah Batas Anggaran Kategori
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
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui kategori");
    } finally {
      setBusy(false);
    }
  }

  // Buka Modal Edit Transaksi
  function openEditTransaction(t: Tx) {
    setEditingTx(t);
    setEditTxType((t.type as any) || "expense");
    setEditTxAmount(t.amount ? t.amount.toLocaleString("id-ID") : "0");
    setEditTxDate(t.date || toISODate(new Date()));
    setEditTxWalletId(t.wallet_id || "");
    setEditTxToWalletId((t as any).to_wallet_id || "");
    setEditTxFee((t as any).fee ? Number((t as any).fee).toLocaleString("id-ID") : "0");
    setEditTxCategoryId(t.category_id || "");
    setEditTxNote(t.note || "");
  }

  // Simpan Perubahan Transaksi
  async function handleSaveTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTx || savingTx) return;
    const amount = parseAmount(editTxAmount);
    if (!amount || amount <= 0) {
      toast.error("Nominal transaksi harus lebih dari 0");
      return;
    }
    if (!editTxWalletId) {
      toast.error("Pilih dompet terlebih dahulu");
      return;
    }
    if (editTxType === "transfer") {
      if (!editTxToWalletId) {
        toast.error("Pilih dompet tujuan transfer");
        return;
      }
      if (editTxWalletId === editTxToWalletId) {
        toast.error("Dompet asal dan tujuan tidak boleh sama");
        return;
      }
    }
    setSavingTx(true);
    try {
      const { error: delError } = await supabase
        .from("transactions")
        .delete()
        .eq("id", editingTx.id);
      if (delError) throw delError;

      const fee = editTxType === "transfer" ? parseAmount(editTxFee) : 0;
      const { error: insError } = await supabase.from("transactions").insert({
        family_id: me.family_id,
        wallet_id: editTxWalletId,
        to_wallet_id: editTxType === "transfer" ? editTxToWalletId : null,
        fee: fee,
        category_id: editTxType === "transfer" ? null : (editTxCategoryId || null),
        type: editTxType,
        amount,
        date: editTxDate,
        note: editTxNote.trim() || (editTxType === "transfer" ? "Transfer Saldo" : "Catatan Transaksi"),
        created_by: editingTx.created_by,
        created_at: editingTx.created_at,
      });
      if (insError) throw insError;

      toast.success("Transaksi berhasil diperbarui");
      setEditingTx(null);
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["transaction-history"] });
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui transaksi");
    } finally {
      setSavingTx(false);
    }
  }

  // Hapus Transaksi
  async function handleDeleteTransaction() {
    if (!txToDelete || deletingTxBusy) return;
    setDeletingTxBusy(true);
    try {
      const { error } = await supabase
        .from("transactions")
        .delete()
        .eq("id", txToDelete.id);
      if (error) throw error;
      toast.success("Transaksi berhasil dihapus");
      setTxToDelete(null);
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["transaction-history"] });
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus transaksi");
    } finally {
      setDeletingTxBusy(false);
    }
  }

  return (
    <div className="relative">
      <Screen>
        {/* Total Kekayaan Bersih */}
        <div className="p-4 bg-sand/40 border border-line rounded-3xl relative overflow-hidden shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[12px] font-medium text-muted block mb-0.5">Total Kekayaan Bersih</span>
              <div className="text-[26px] font-bold text-ink tracking-tight">
                {rp(netWorth)}
              </div>
            </div>
            <Chip variant={netWorth >= 0 ? "success" : "danger"}>
              {netWorth >= 0 ? "Surplus" : "Defisit"}
            </Chip>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-line/60">
            <div>
              <span className="text-[11px] text-muted block">Total Kas & Saldo</span>
              <span className="text-[13px] font-semibold text-ink">{rp(totalKas)}</span>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-muted block">Tagihan Belum Lunas</span>
              <span className="text-[13px] font-semibold text-terra">{rp(totalTagihan)}</span>
            </div>
          </div>
        </div>

        {/* Kartu Ringkasan Sisa Utang & Piutang */}
        <Link to="/utang" className="block active:scale-[0.99] transition-transform">
          <div className="p-3 bg-surface border border-line rounded-2xl flex items-center justify-between shadow-sm hover:border-terra/40 transition-colors">
            <div className="flex items-center gap-2.5">
              <span className="text-[18px]">🤝</span>
              <div>
                <span className="text-[12px] font-semibold text-ink block leading-tight">Utang & Piutang</span>
                <span className="text-[11px] text-muted block">
                  {debtList.length > 0 ? `${debtList.filter((d) => d.status === "active").length} catatan aktif` : "Kelola pinjaman keluarga"}
                </span>
              </div>
            </div>
            <div className="text-right flex items-center gap-3">
              <div>
                <span className="text-[10px] text-terra font-medium block">Sisa Utang: {rp(debtSum.totalHutangSisa)}</span>
                <span className="text-[10px] text-sage font-medium block">Sisa Piutang: {rp(debtSum.totalPiutangSisa)}</span>
              </div>
              <span className="text-muted text-[13px]">›</span>
            </div>
          </div>
        </Link>

        {/* Tombol Aksi Cepat */}
        <div className="grid grid-cols-5 gap-1.5">
          <button
            onClick={() => setSheetMode("catat")}
            className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
          >
            <span className="w-8 h-8 rounded-xl bg-terra/10 text-terra flex items-center justify-center text-[15px]">
              ✎
            </span>
            <span className="text-[11px] font-medium text-ink">Catat</span>
          </button>

          <button
            onClick={() => setSheetMode("transfer")}
            className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
          >
            <span className="w-8 h-8 rounded-xl bg-sage/15 text-sage flex items-center justify-center text-[15px]">
              ⇄
            </span>
            <span className="text-[11px] font-medium text-ink">Transfer</span>
          </button>

          <button
            onClick={() => {
              setHistoryPage(1);
              setSheetMode("transaksi");
            }}
            className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
          >
            <span className="w-8 h-8 rounded-xl bg-sand text-ink flex items-center justify-center text-[15px]">
              📜
            </span>
            <span className="text-[11px] font-medium text-ink">Riwayat</span>
          </button>

          <button
            onClick={() => {
              setShowAddWallet(false);
              setSheetMode("dompet");
            }}
            className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
          >
            <span className="w-8 h-8 rounded-xl bg-sand text-ink flex items-center justify-center text-[15px]">
              💳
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
            <span className="w-8 h-8 rounded-xl bg-sand text-ink flex items-center justify-center text-[15px]">
              📊
            </span>
            <span className="text-[11px] font-medium text-ink">Budget</span>
          </button>
        </div>

        {/* Carousel Dompet Horizontal */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[13px] font-bold text-ink">Daftar Dompet</span>
            <button
              onClick={() => {
                setShowAddWallet(false);
                setSheetMode("dompet");
              }}
              className="text-[12px] font-semibold text-terra hover:underline"
            >
              Kelola ({wallets.length})
            </button>
          </div>

          <WalletCarousel
            wallets={wallets}
            walletBalances={walletBalances}
            onOpenManage={() => {
              setShowAddWallet(false);
              setSheetMode("dompet");
            }}
          />
        </div>

        {/* Peringatan Anggaran / Overbudget */}
        {overBudgetCategories.length > 0 && (
          <div className="p-3 bg-terra/10 border border-terra/20 rounded-2xl space-y-1.5">
            <div className="text-[12px] font-bold text-terra flex items-center gap-1.5">
              <span>⚠️</span> Perhatian Anggaran Melebihi Batas
            </div>
            <div className="space-y-1">
              {overBudgetCategories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between text-[11px]">
                  <div>
                    <span className="font-semibold text-ink">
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
                      setEditBudgetAmount(cat.budget ? cat.budget.toLocaleString("id-ID") : "");
                      setSheetMode("budget");
                    }}
                    className="text-[11px] font-bold text-terra underline"
                  >
                    Atur
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Transaksi Terbaru */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[13px] font-bold text-ink">Transaksi Terbaru</span>
            <button
              onClick={() => {
                setHistoryPage(1);
                setSheetMode("transaksi");
              }}
              className="text-[12px] font-semibold text-terra hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="p-6 text-center bg-sand/30 rounded-2xl border border-line text-muted text-[13px]">
              Belum ada transaksi bulan ini. Ketuk tombol <strong>Catat</strong> di atas untuk mulai.
            </div>
          ) : (
            <Card className="!p-0 overflow-hidden divide-y divide-line/60">
              {transactions.slice(0, 5).map((t) => {
                const w = wallets.find((item) => item.id === t.wallet_id);
                const toW = t.to_wallet_id ? wallets.find((item) => item.id === t.to_wallet_id) : null;
                const cat = categories.find((c) => c.id === t.category_id);
                const isInc = t.type === "income";
                const isTransfer = t.type === "transfer";
                const rowBg = isInc ? "bg-sage/10" : isTransfer ? "bg-sand/40" : "bg-terra/[0.07]";

                return (
                  <div
                    key={t.id}
                    className={`px-3.5 py-2.5 flex items-center justify-between transition-colors ${rowBg}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-surface border border-line flex items-center justify-center text-[14px] shrink-0">
                        {isTransfer ? "⇄" : isInc ? "↓" : cat?.icon ?? "•"}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[13px] font-semibold text-ink block truncate leading-tight">
                          {isTransfer ? `Transfer: ${w?.name ?? "Dompet"} › ${toW?.name ?? "Dompet"}` : (t.note || cat?.name || "Tanpa Keterangan")}
                        </span>
                        <span className="text-[11px] text-muted block truncate mt-0.5">
                          {shortDate(t.date)} · {w?.name ?? "Dompet"}
                          {!isTransfer && cat?.name && t.note ? ` · ${cat.name}` : ""}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 pl-2">
                      <span className={`text-[13px] font-bold block ${isInc ? "text-sage" : isTransfer ? "text-ink" : "text-terra"}`}>
                        {isInc ? `+${rpShort(t.amount)}` : isTransfer ? rpShort(t.amount) : `-${rpShort(t.amount)}`}
                      </span>
                      <span className="text-[10px] text-muted uppercase font-medium block">
                        {isTransfer ? "Trf" : isInc ? "Masuk" : "Keluar"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </Card>
          )}
        </div>

        {/* Grafik Arus Kas 6 Bulan Terakhir */}
        {monthlyChart && monthlyChart.months.length > 0 && (
          <div className="space-y-2">
            <span className="text-[13px] font-bold text-ink px-0.5 block">Tren Arus Kas (6 Bulan)</span>
            <Card className="p-4 space-y-3">
              <div className="grid grid-cols-6 gap-2 items-end h-28 pt-4">
                {monthlyChart.months.map((m, idx) => {
                  const incH = Math.min(100, Math.round((m.income / (monthlyChart.maxVal || 1)) * 100));
                  const expH = Math.min(100, Math.round((m.expense / (monthlyChart.maxVal || 1)) * 100));

                  return (
                    <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end">
                      <div className="flex gap-1 items-end w-full justify-center h-20">
                        <div
                          style={{ height: `${Math.max(4, incH)}%` }}
                          className="w-2.5 bg-sage rounded-t-sm transition-all"
                          title={`Masuk: ${rp(m.income)}`}
                        />
                        <div
                          style={{ height: `${Math.max(4, expH)}%` }}
                          className="w-2.5 bg-terra rounded-t-sm transition-all"
                          title={`Keluar: ${rp(m.expense)}`}
                        />
                      </div>
                      <span className="text-[10px] text-muted font-medium">{m.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-4 text-[11px] text-muted pt-2 border-t border-line/60">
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
          onClose={() => {
            closeKb();
            setSheetMode("none");
          }}
          wallets={wallets}
          categories={categories}
          me={me}
          walletBalances={walletBalances}
        />
      )}

      {/* Sheet Transfer Antar Dompet */}
      {sheetMode === "transfer" && (
        <TransferSheet
          onClose={() => {
            closeKb();
            setSheetMode("none");
          }}
          wallets={wallets}
          me={me}
          walletBalances={walletBalances}
        />
      )}

      {/* Sheet Riwayat Lengkap Transaksi */}
      {sheetMode === "transaksi" && (
        <Sheet
          open={true}
          onClose={() => {
            closeKb();
            setSheetMode("none");
          }}
          title="Riwayat Transaksi"
          className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px]"
        >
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
                                ? "bg-amber-500/10"
                                : "bg-terra/10"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-[17px] shrink-0">
                                {isTransfer ? "⇄" : cat?.icon || (isIncome ? "💰" : "🛍️")}
                              </span>
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-ink truncate">
                                  {isTransfer ? "Transfer Antar Dompet" : t.note || cat?.name || (isIncome ? "Pemasukan" : "Pengeluaran")}
                                </div>
                                <div className="text-[11px] text-muted truncate">
                                  {w?.name || "Dompet"}
                                  {isTransfer && t.to_wallet_id && (
                                    <> → {wallets.find((item) => item.id === t.to_wallet_id)?.name || "Dompet Tujuan"}</>
                                  )}
                                  {t.note && isTransfer ? ` • ${t.note}` : ""}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className={`text-[13px] font-bold ${isIncome ? "text-sage" : isTransfer ? "text-amber-600" : "text-terra"}`}>
                                {isIncome ? "+" : isTransfer ? "" : "-"}
                                {rp(t.amount)}
                              </div>
                              {isTransfer && Number(t.fee || 0) > 0 && (
                                <div className="text-[10px] text-muted">Biaya {rp(Number(t.fee))}</div>
                              )}
                            </div>
                          </TransactionSpotlight>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {filteredTransactions.length === 0 && (
                <div className="p-8 text-center text-muted text-[13px]">
                  Tidak ada transaksi yang cocok dengan filter yang dipilih.
                </div>
              )}
            </div>
          </div>
        </Sheet>
      )}

      {/* Sheet Edit Transaksi */}
      {editingTx && (
        <Sheet
          open={true}
          onClose={() => {
            if (!savingTx) {
              closeKb();
              setEditingTx(null);
            }
          }}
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
                    readOnly
                    inputMode="none"
                    placeholder="0"
                    value={editTxAmount}
                    onClick={(e) =>
                      openKb(
                        "edit_amount",
                        "numeric",
                        "Nominal Transfer",
                        true,
                        editTxAmount,
                        setEditTxAmount,
                        e.currentTarget
                      )
                    }
                    className={`cursor-pointer transition-all duration-200 ${
                      activeKbField === "edit_amount"
                        ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                        : ""
                    }`}
                  />
                </Field>
                <Field label="Biaya Admin (Rp)">
                  <TextInput
                    readOnly
                    inputMode="none"
                    placeholder="0"
                    value={editTxFee}
                    onClick={(e) =>
                      openKb(
                        "edit_fee",
                        "numeric",
                        "Biaya Admin",
                        true,
                        editTxFee,
                        setEditTxFee,
                        e.currentTarget
                      )
                    }
                    className={`cursor-pointer transition-all duration-200 ${
                      activeKbField === "edit_fee"
                        ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                        : ""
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
                    placeholder="0"
                    value={editTxAmount}
                    onClick={(e) =>
                      openKb(
                        "edit_amount",
                        "numeric",
                        "Nominal Transaksi",
                        true,
                        editTxAmount,
                        setEditTxAmount,
                        e.currentTarget
                      )
                    }
                    className={`cursor-pointer transition-all duration-200 ${
                      activeKbField === "edit_amount"
                        ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                        : ""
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
                  placeholder="Keterangan transaksi..."
                  value={editTxNote}
                  onClick={(e) =>
                    openKb(
                      "edit_note",
                      "text",
                      "Keterangan Transaksi",
                      false,
                      editTxNote,
                      setEditTxNote,
                      e.currentTarget
                    )
                  }
                  className={`cursor-pointer transition-all duration-200 ${
                    activeKbField === "edit_note"
                      ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                      : ""
                  }`}
                />
              </Field>
            </div>

            <div className="col-span-2 flex gap-2 pt-1">
              <Btn
                type="button"
                variant="ghost"
                className="h-10 flex-1 rounded-lg px-3 text-[14px]"
                onClick={() => {
                  closeKb();
                  setEditingTx(null);
                }}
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
            closeKb();
            setSheetMode("none");
            setShowAddWallet(false);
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
                onClick={() => {
                  closeKb();
                  setShowAddWallet(!showAddWallet);
                }}
              >
                {showAddWallet ? "Tutup Form" : "+ Tambah Dompet"}
              </Btn>
            </div>

            {showAddWallet && (
              <form onSubmit={handleAddWallet} className="p-4 bg-sand/30 rounded-2xl border border-line space-y-3 shrink-0 overflow-y-auto max-h-[40vh]">
                <div className="text-[13px] font-semibold text-ink">Tambah Dompet Baru</div>
                <Field label="Nama Dompet / Bank">
                  <TextInput
                    readOnly
                    inputMode="none"
                    placeholder="Contoh: BCA Utama, Gopay, Kas Tunai"
                    value={wName}
                    onClick={(e) =>
                      openKb(
                        "wallet_name",
                        "text",
                        "Nama Dompet / Bank",
                        false,
                        wName,
                        setWName,
                        e.currentTarget
                      )
                    }
                    className={`cursor-pointer transition-all duration-200 ${
                      activeKbField === "wallet_name"
                        ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                        : ""
                    }`}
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
                      readOnly
                      inputMode="none"
                      placeholder="Contoh: 8892"
                      value={wLast4}
                      onClick={(e) =>
                        openKb(
                          "wallet_last4",
                          "numeric",
                          "4 Digit Terakhir",
                          false,
                          wLast4,
                          setWLast4,
                          e.currentTarget
                        )
                      }
                      className={`cursor-pointer transition-all duration-200 ${
                        activeKbField === "wallet_last4"
                          ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                          : ""
                      }`}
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
                  <Btn type="button" variant="ghost" className="flex-1" onClick={() => { closeKb(); setShowAddWallet(false); }}>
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
            closeKb();
            setSheetMode("none");
            setEditCatId(null);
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
                    value={editCatName}
                    onClick={(e) =>
                      openKb(
                        "cat_name",
                        "text",
                        "Nama Kategori",
                        false,
                        editCatName,
                        setEditCatName,
                        e.currentTarget
                      )
                    }
                    className={`cursor-pointer transition-all duration-200 ${
                      activeKbField === "cat_name"
                        ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                        : ""
                    }`}
                    required
                  />
                </Field>
                <Field label="Limit Anggaran Bulanan (Rp)">
                  <TextInput
                    readOnly
                    inputMode="none"
                    placeholder="Contoh: 1.500.000 (0 jika tanpa limit)"
                    value={editBudgetAmount}
                    onClick={(e) =>
                      openKb(
                        "cat_budget",
                        "numeric",
                        "Limit Anggaran Bulanan",
                        true,
                        editBudgetAmount,
                        setEditBudgetAmount,
                        e.currentTarget
                      )
                    }
                    className={`cursor-pointer transition-all duration-200 ${
                      activeKbField === "cat_budget"
                        ? "ring-2 ring-terra bg-surface shadow-[0_0_15px_rgba(198,90,51,0.25)] relative z-[89]"
                        : ""
                    }`}
                  />
                </Field>
                <div className="flex gap-2 pt-2">
                  <Btn
                    type="button"
                    variant="ghost"
                    onClick={() => { closeKb(); setEditCatId(null); }}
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
                    closeKb();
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

      {/* Virtual Keyboard Global */}
      <CustomKeyboard
        open={kbConfig.open}
        mode={kbConfig.mode}
        title={kbConfig.title}
        isCurrency={kbConfig.isCurrency}
        value={kbConfig.value}
        onChange={kbConfig.onChange}
        onClose={closeKb}
      />
    </div>
  );
}
