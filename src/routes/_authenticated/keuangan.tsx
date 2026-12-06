import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { walletBalance, budgetStatus } from "@/lib/finance";
import { rp, rpShort, shortDate, toISODate } from "@/lib/format";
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
  loader: ({ context }) => context.queryClient.ensureQueryData(financeQuery()),
  component: KeuanganPage,
});

function KeuanganPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(financeQuery());
  const [sheetMode, setSheetMode] = useState<"none" | "catat" | "transfer" | "transaksi" | "dompet" | "budget">("none");

  // Form states untuk catat transaksi (dengan pilihan tanggal)
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [txDate, setTxDate] = useState(() => toISODate(new Date()));
  const [txAmount, setTxAmount] = useState("");
  const [txWalletId, setTxWalletId] = useState("");
  const [txCatId, setTxCatId] = useState("");
  const [txNote, setTxNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Form states untuk transfer (dengan pilihan tanggal)
  const [trFromId, setTrFromId] = useState("");
  const [trToId, setTrToId] = useState("");
  const [trDate, setTrDate] = useState(() => toISODate(new Date()));
  const [trAmount, setTrAmount] = useState("");
  const [trFee, setTrFee] = useState("0");
  const [trNote, setTrNote] = useState("");

  // States untuk lembar Semua Transaksi (Filter tipe, tanggal, & pencarian)
  const [filterTxType, setFilterTxType] = useState<"all" | "expense" | "income" | "transfer">("all");
  const [filterDate, setFilterDate] = useState("");
  const [searchTx, setSearchTx] = useState("");

  // States untuk lembar Tambah Dompet
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [wName, setWName] = useState("");
  const [wKind, setWKind] = useState<"bank" | "ewallet" | "cash">("bank");
  const [wLast4, setWLast4] = useState("");

  // States untuk Ubah Budget Kategori
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [editBudgetAmount, setEditBudgetAmount] = useState("");

  if (!data) return null;
  const { wallets, categories, bills, transactions, me } = data;

  // 1. Perhitungan Saldo per Dompet & Kas Bebas
  const walletBalances = useMemo(() => {
    return wallets.map((w) => ({
      ...w,
      balance: walletBalance(w, transactions),
    }));
  }, [wallets, transactions]);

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

  // 3. Pemasukan & Pengeluaran Bulan Berjalan
  const now = new Date();
  const curMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const { incomeMonth, expenseMonth } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const t of transactions) {
      if (!t.date.startsWith(curMonthPrefix)) continue;
      const amt = Number(t.amount);
      if (t.type === "income") inc += amt;
      else if (t.type === "expense") exp += amt;
      else if (t.type === "transfer") exp += Number(t.fee || 0);
    }
    return { incomeMonth: inc, expenseMonth: exp };
  }, [transactions, curMonthPrefix]);

  const kekayaanBersih = totalKas - sisaUtang;

  // 4. Analisis Pengeluaran per Kategori & Status Budget
  const categoryBudgets = useMemo(() => {
    const spentByCat: Record<string, number> = {};
    for (const t of transactions) {
      if (t.type === "expense" && t.category_id && t.date.startsWith(curMonthPrefix)) {
        spentByCat[t.category_id] = (spentByCat[t.category_id] || 0) + Number(t.amount);
      }
    }
    return categories.map((c) => {
      const budget = Number(c.budget || 0);
      const spent = spentByCat[c.id] || 0;
      const status = budgetStatus(spent, budget);
      return { ...c, spent, budget, status };
    });
  }, [categories, transactions, curMonthPrefix]);

  const overBudgetCategories = useMemo(() => {
    return categoryBudgets.filter((c) => c.budget > 0 && c.status.over);
  }, [categoryBudgets]);

  const totalBudgeted = useMemo(() => {
    return categoryBudgets.reduce((sum, c) => sum + c.budget, 0);
  }, [categoryBudgets]);

  const totalSpentInBudget = useMemo(() => {
    return categoryBudgets.reduce((sum, c) => sum + c.spent, 0);
  }, [categoryBudgets]);

  // 5. Data Grafik 6 Bulan Terakhir
  const monthlyChart = useMemo(() => {
    const months: { label: string; key: string; inc: number; exp: number }[] = [];
    const blnNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({ label: blnNames[d.getMonth()]!, key, inc: 0, exp: 0 });
    }
    for (const t of transactions) {
      const ym = t.date.slice(0, 7);
      const target = months.find((m) => m.key === ym);
      if (target) {
        if (t.type === "income") target.inc += Number(t.amount);
        else if (t.type === "expense") target.exp += Number(t.amount);
      }
    }
    const maxVal = Math.max(...months.map((m) => Math.max(m.inc, m.exp)), 1);
    return { months, maxVal };
  }, [transactions, now]);

  // 6. Transaksi Terfilter untuk Sheet Riwayat Transaksi
  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (filterTxType !== "all" && t.type !== filterTxType) return false;
      if (filterDate && t.date !== filterDate) return false;
      if (searchTx.trim()) {
        const q = searchTx.toLowerCase();
        const note = (t.note || "").toLowerCase();
        const w = wallets.find((item) => item.id === t.wallet_id)?.name.toLowerCase() || "";
        return note.includes(q) || w.includes(q);
      }
      return true;
    });
  }, [transactions, filterTxType, filterDate, searchTx, wallets]);

  // Simpan Transaksi Baru
  async function handleCatat(e: React.FormEvent) {
    e.preventDefault();
    if (!txAmount || !txWalletId) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("transactions").insert({
        family_id: me.family_id,
        member_id: me.id,
        wallet_id: txWalletId,
        category_id: txCatId || null,
        type: txType,
        amount: Number(txAmount.replace(/\D/g, "")),
        fee: 0,
        date: txDate || toISODate(new Date()),
        note: txNote.trim(),
      });
      if (error) throw error;
      toast.success("Transaksi berhasil dicatat!");
      setSheetMode("none");
      setTxAmount("");
      setTxNote("");
      setTxDate(toISODate(new Date()));
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mencatat transaksi.");
    } finally {
      setBusy(false);
    }
  }

  // Simpan Transfer Antar Dompet
  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!trFromId || !trToId || trFromId === trToId || !trAmount) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("transactions").insert({
        family_id: me.family_id,
        member_id: me.id,
        wallet_id: trFromId,
        to_wallet_id: trToId,
        type: "transfer",
        amount: Number(trAmount.replace(/\D/g, "")),
        fee: Number(trFee.replace(/\D/g, "") || 0),
        date: trDate || toISODate(new Date()),
        note: trNote.trim() || "Transfer antar dompet",
      });
      if (error) throw error;
      toast.success("Transfer berhasil dicatat!");
      setSheetMode("none");
      setTrAmount("");
      setTrNote("");
      setTrDate(toISODate(new Date()));
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memproses transfer.");
    } finally {
      setBusy(false);
    }
  }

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
        last4: wLast4.trim() || "",
        sort: wallets.length,
      });
      if (error) throw error;
      toast.success("Dompet baru berhasil ditambahkan!");
      setWName("");
      setWLast4("");
      setShowAddWallet(false);
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambahkan dompet.");
    } finally {
      setBusy(false);
    }
  }

  // Simpan Batas Budget Kategori
  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!editCatId) return;
    setBusy(true);
    try {
      const val = Number(editBudgetAmount.replace(/\D/g, "") || 0);
      const { error } = await supabase
        .from("categories")
        .update({ budget: val })
        .eq("id", editCatId);
      if (error) throw error;
      toast.success("Batas anggaran berhasil diperbarui!");
      setEditCatId(null);
      setEditBudgetAmount("");
      qc.invalidateQueries({ queryKey: ["keuangan"] });
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui anggaran.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px] pb-24">
      <Header title="Keuangan" />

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
                setTxWalletId(wallets[0]?.id || "");
                setTxCatId(categories[0]?.id || "");
                setTxDate(toISODate(new Date()));
                setSheetMode("catat");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-terra/10 text-terra flex items-center justify-center font-bold text-[17px]">
                +
              </span>
              <span className="text-[11px] font-medium text-ink">Catat</span>
            </button>

            <button
              onClick={() => {
                setTrFromId(wallets[0]?.id || "");
                setTrToId(wallets[1]?.id || wallets[0]?.id || "");
                setTrDate(toISODate(new Date()));
                setSheetMode("transfer");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand text-ink flex items-center justify-center font-bold text-[15px]">
                ⇄
              </span>
              <span className="text-[11px] font-medium text-ink">Transfer</span>
            </button>

            <button
              onClick={() => {
                setFilterDate("");
                setSheetMode("transaksi");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand text-ink flex items-center justify-center font-bold text-[14px]">
                📑
              </span>
              <span className="text-[11px] font-medium text-ink">Transaksi</span>
            </button>

            <button
              onClick={() => {
                setShowAddWallet(false);
                setSheetMode("dompet");
              }}
              className="bg-surface border border-line rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform shadow-sm"
            >
              <span className="w-8 h-8 rounded-full bg-sand text-ink flex items-center justify-center font-bold text-[14px]">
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
              <span className="w-8 h-8 rounded-full bg-clay/30 text-ink flex items-center justify-center font-bold text-[14px]">
                📊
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
                setShowAddWallet(true);
                setSheetMode("dompet");
              }}
              className="text-[12px] text-terra font-semibold active:opacity-75"
            >
              + Tambah
            </button>
          </div>
          <div className="space-y-2.5">
            {walletBalances.map((w, idx) => (
              <div
                key={w.id}
                className={`rounded-[24px] p-4 text-white shadow-sm flex items-center justify-between ${
                  idx % 2 === 0 ? "bg-[#C65A33]" : "bg-[#2B211B]"
                }`}
              >
                <div>
                  <div className="text-[11px] font-medium opacity-80 uppercase tracking-wider">{w.kind}</div>
                  <div className="text-[16px] font-semibold mt-0.5">{w.name}</div>
                  <div className="text-[11px] opacity-75 mt-1">
                    {w.last4 ? `•••• •••• ${w.last4}` : w.label || "Dompet Aktif"}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] opacity-75 block font-medium">SALDO</span>
                  <span className="text-[17px] font-bold tracking-tight">{rp(w.balance)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sorotan Perlu Perhatian */}
        <div>
          <SectionTitle>Perlu Perhatian</SectionTitle>
          <div className="grid grid-cols-2 gap-2.5">
            <Card className="p-3.5 bg-surface border border-line">
              <span className="text-[10px] text-muted font-semibold block uppercase">Sisa Utang</span>
              <span className="text-[16px] font-bold text-terra mt-1 block">{rpShort(sisaUtang)}</span>
              <span className="text-[11px] text-muted mt-0.5 block">{unpaidBills.length} catatan berjalan</span>
            </Card>

            <Card className="p-3.5 bg-surface border border-line">
              <span className="text-[10px] text-muted font-semibold block uppercase">Cicilan Aktif</span>
              <span className="text-[16px] font-bold text-ink mt-1 block">{activeCicilan.length}</span>
              <span className="text-[11px] text-muted mt-0.5 block">
                {activeCicilan[0]?.due_date ? `Jatuh tempo ${shortDate(new Date(activeCicilan[0].due_date))}` : "Lancar"}
              </span>
            </Card>

            <Card
              className="p-3.5 bg-surface border border-line cursor-pointer active:scale-98 transition-transform"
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
            </Card>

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
                setFilterDate("");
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
              const isIncome = t.type === "income";
              const isTransfer = t.type === "transfer";
              return (
                <div
                  key={t.id}
                  className={`p-3.5 flex items-center justify-between ${
                    idx !== 0 ? "border-t border-line/60" : ""
                  }`}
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
                    <div>
                      <div className="text-[13px] font-semibold text-ink">{t.note || "Transaksi"}</div>
                      <div className="text-[11px] text-muted mt-0.5">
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

      {/* Sheet Catat Transaksi (dengan pilihan tanggal) */}
      <Sheet open={sheetMode === "catat"} onClose={() => setSheetMode("none")} title="Catat Transaksi">
        <form onSubmit={handleCatat} className="space-y-4">
          <div className="flex rounded-full bg-sand/60 p-1">
            <button
              type="button"
              onClick={() => setTxType("expense")}
              className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
                txType === "expense" ? "bg-terra text-white shadow-sm" : "text-muted"
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setTxType("income")}
              className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
                txType === "income" ? "bg-sage text-white shadow-sm" : "text-muted"
              }`}
            >
              Pemasukan
            </button>
          </div>

          <Field label="Tanggal Transaksi">
            <TextInput
              required
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
            />
          </Field>

          <Field label="Nominal (Rp)">
            <TextInput
              required
              type="number"
              placeholder="0"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
            />
          </Field>

          <Field label="Pilih Dompet / Akun">
            <Select value={txWalletId} onChange={(e) => setTxWalletId(e.target.value)}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({rpShort(walletBalance(w, transactions))})
                </option>
              ))}
            </Select>
          </Field>

          {txType === "expense" && categories.length > 0 && (
            <Field label="Kategori">
              <Select value={txCatId} onChange={(e) => setTxCatId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Catatan / Keperluan">
            <TextInput
              placeholder="Contoh: Belanja mingguan"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Simpan Transaksi"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Transfer Antar Dompet (dengan pilihan tanggal) */}
      <Sheet open={sheetMode === "transfer"} onClose={() => setSheetMode("none")} title="Transfer Antar Dompet">
        <form onSubmit={handleTransfer} className="space-y-4">
          <Field label="Tanggal Transfer">
            <TextInput
              required
              type="date"
              value={trDate}
              onChange={(e) => setTrDate(e.target.value)}
            />
          </Field>

          <Field label="Dari Dompet">
            <Select value={trFromId} onChange={(e) => setTrFromId(e.target.value)}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({rpShort(walletBalance(w, transactions))})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Ke Dompet">
            <Select value={trToId} onChange={(e) => setTrToId(e.target.value)}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Nominal Transfer (Rp)">
            <TextInput
              required
              type="number"
              placeholder="0"
              value={trAmount}
              onChange={(e) => setTrAmount(e.target.value)}
            />
          </Field>

          <Field label="Biaya Admin (jika ada)">
            <TextInput
              type="number"
              placeholder="0"
              value={trFee}
              onChange={(e) => setTrFee(e.target.value)}
            />
          </Field>

          <Field label="Catatan">
            <TextInput
              placeholder="Contoh: Isi saldo dompet harian"
              value={trNote}
              onChange={(e) => setTrNote(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Kirim Transfer"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Semua Transaksi (Riwayat Lengkap) */}
      <Sheet
        open={sheetMode === "transaksi"}
        onClose={() => setSheetMode("none")}
        title="Riwayat Transaksi"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <TextInput
              placeholder="Cari transaksi atau dompet..."
              value={searchTx}
              onChange={(e) => setSearchTx(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <TextInput
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                />
              </div>
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate("")}
                  className="text-[12px] text-terra font-semibold px-2 py-1 shrink-0"
                >
                  Semua Tanggal
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <Chip active={filterTxType === "all"} onClick={() => setFilterTxType("all")}>
              Semua
            </Chip>
            <Chip active={filterTxType === "expense"} onClick={() => setFilterTxType("expense")}>
              Pengeluaran
            </Chip>
            <Chip active={filterTxType === "income"} onClick={() => setFilterTxType("income")}>
              Pemasukan
            </Chip>
            <Chip active={filterTxType === "transfer"} onClick={() => setFilterTxType("transfer")}>
              Transfer
            </Chip>
          </div>

          <div className="max-h-[46vh] overflow-y-auto space-y-2 pr-1">
            {filteredTransactions.map((t) => {
              const w = wallets.find((item) => item.id === t.wallet_id);
              const cat = categories.find((c) => c.id === t.category_id);
              const isIncome = t.type === "income";
              const isTransfer = t.type === "transfer";
              return (
                <div
                  key={t.id}
                  className="p-3 bg-sand/30 rounded-2xl flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-[13px] ${
                        isIncome
                          ? "bg-sage/15 text-sage"
                          : isTransfer
                          ? "bg-sand text-ink"
                          : "bg-terra/10 text-terra"
                      }`}
                    >
                      {isIncome ? "↙" : isTransfer ? "⇄" : "↗"}
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-ink">{t.note || "Transaksi"}</div>
                      <div className="text-[11px] text-muted mt-0.5">
                        {shortDate(new Date(t.date))} · {w?.name || "Dompet"}
                        {cat ? ` · ${cat.name}` : ""}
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
            {filteredTransactions.length === 0 && (
              <div className="p-8 text-center text-muted text-[13px]">
                Tidak ada transaksi yang cocok.
              </div>
            )}
          </div>
        </div>
      </Sheet>

      {/* Sheet Kelola & Tambah Dompet */}
      <Sheet
        open={sheetMode === "dompet"}
        onClose={() => setSheetMode("none")}
        title={showAddWallet ? "Tambah Dompet Baru" : "Daftar Dompet"}
      >
        {showAddWallet ? (
          <form onSubmit={handleAddWallet} className="space-y-4">
            <Field label="Nama Dompet / Rekening">
              <TextInput
                required
                placeholder="Contoh: BCA Utama, GoPay, Dompet Tunai"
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
              {walletBalances.map((w) => (
                <div
                  key={w.id}
                  className="p-3.5 bg-sand/30 rounded-2xl flex items-center justify-between"
                >
                  <div>
                    <div className="text-[10px] text-muted uppercase font-semibold">{w.kind}</div>
                    <div className="text-[14px] font-semibold text-ink mt-0.5">{w.name}</div>
                    <div className="text-[11px] text-muted">
                      {w.last4 ? `•••• ${w.last4}` : w.label || "Akun Aktif"}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-muted block font-medium">Saldo</span>
                    <span className="text-[14px] font-bold text-ink">{rp(w.balance)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Sheet>

      {/* Sheet Anggaran / Budget Lengkap */}
      <Sheet
        open={sheetMode === "budget"}
        onClose={() => setSheetMode("none")}
        title="Anggaran Bulanan"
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
                Atur Batas Anggaran: {categories.find((c) => c.id === editCatId)?.name}
              </div>
              <Field label="Nominal Budget Bulanan (Rp)">
                <TextInput
                  required
                  type="number"
                  placeholder="0"
                  value={editBudgetAmount}
                  onChange={(e) => setEditBudgetAmount(e.target.value)}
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
                  {busy ? "Menyimpan…" : "Simpan Budget"}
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
                  setEditBudgetAmount(String(cat.budget || ""));
                }}
                className="p-3.5 bg-sand/30 hover:bg-sand/50 transition-colors rounded-2xl cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px]">{cat.icon || "🏷️"}</span>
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

      <TabBar />
    </div>
  );
}
