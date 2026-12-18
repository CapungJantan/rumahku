import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { applyOptimisticTx } from "@/lib/finance-optimistic";
import { rpShort, toISODate } from "@/lib/format";
import type { Category, Tx, Wallet } from "@/lib/data";
import { Btn, CustomSelect, Field, Select, Sheet, TextInput } from "@/components/app/ui";
import { fmtAmountInput, parseAmount } from "@/lib/format";
import { CustomKeyboard } from "./custom-keyboard";

type NewTx = Omit<Tx, "id" | "created_at"> & Partial<Pick<Tx, "id" | "created_at">>;
type Me = { id: string; family_id: string };
type WalletBalance = { id: string; balance: number };

const dateClass = "block appearance-none text-left leading-[3rem] min-w-0 [&::-webkit-date-and-time-value]:text-left";

/** Saves a transaction while the screen shows it instantly; rolls back if saving fails. */
function useOptimisticTx(successMsg: string, failMsg: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (row: NewTx) => {
      const { id: _id, created_at: _c, ...insert } = row;
      const { error } = await supabase.from("transactions").insert(insert as never);
      if (error) throw error;
    },
    onMutate: async (row) => {
      const key = financeQuery().queryKey;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData(key);
      if (prev) {
        const tx = { ...row, id: `tmp-${Date.now()}`, created_at: new Date().toISOString() } as Tx;
        qc.setQueryData(key, applyOptimisticTx(prev, tx, String(key[1])));
      }
      return { prev, key };
    },
    onError: (err: Error, _row, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
      toast.error(err.message || failMsg);
    },
    onSuccess: () => toast.success(successMsg),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["keuangan"] });
      void qc.invalidateQueries({ queryKey: ["beranda"] });
    },
  });
}

const amountOf = (s: string) => Number(s.replace(/\D/g, "") || 0);

export function CatatSheet({ onClose, me, wallets, categories, walletBalances }: {
  onClose: () => void; me: Me; wallets: Wallet[]; categories: Category[]; walletBalances: WalletBalance[];
}) {
  const qc = useQueryClient();
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [txDate, setTxDate] = useState(() => toISODate(new Date()));
  const [txAmount, setTxAmount] = useState("");
  const [txWalletId, setTxWalletId] = useState(wallets[0]?.id ?? "");
  const [txCatId, setTxCatId] = useState(categories[0]?.id ?? "");
  const [txNote, setTxNote] = useState("");

  const [activeKeyboard, setActiveKeyboard] = useState<{
    open: boolean;
    field: "amount" | "note";
  }>({ open: false, field: "amount" });

  // State untuk tambah kategori baru
  const [catList, setCatList] = useState(categories);
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);
  // State untuk edit kategori yang sedang dipilih
  const [isEditingCat, setIsEditingCat] = useState(false);
  const [editCatName, setEditCatName] = useState("");
  const [updatingCat, setUpdatingCat] = useState(false);

  // Kategori default bila database belum memiliki kategori pemasukan
  const DEFAULT_INCOME_CATS = [
    { id: "inc-gaji", name: "Gaji", kind: "income", budget: 0, family_id: me.family_id },
    { id: "inc-bonus", name: "Bonus", kind: "income", budget: 0, family_id: me.family_id },
    { id: "inc-transfer", name: "Transfer", kind: "income", budget: 0, family_id: me.family_id },
  ];

  // Gabungkan kategori dari server dengan kategori default jika belum ada
  useEffect(() => {
    const hasIncomeCats = categories.some((c) => c.kind === "income");
    if (!hasIncomeCats) {
      setCatList([...categories, ...DEFAULT_INCOME_CATS]);
    } else {
      setCatList(categories);
    }
  }, [categories]);

  // Saat txType berubah (Pengeluaran / Pemasukan), pilih kategori pertama yang cocok
  useEffect(() => {
    const available = catList.filter((c) => !c.kind || c.kind === txType);
    if (available.length > 0) {
      setTxCatId(available[0]!.id);
    } else {
      setTxCatId("");
    }
    setIsAddingCat(false);
    setIsEditingCat(false);
  }, [txType, catList]);


  async function handleAddCategory(e: React.MouseEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const { data, error } = await supabase
        .from("categories")
        .insert({
          family_id: me.family_id,
          name: newCatName.trim(),
          kind: txType,
          budget: 0,
        })
        .select()
        .single();
      if (error) throw error;
      toast.success("Kategori baru ditambahkan!");
      setCatList((prev) => [...prev, data]);
      setTxCatId(data.id);
      setNewCatName("");
      setIsAddingCat(false);
      void qc.invalidateQueries({ queryKey: ["keuangan"] });
      void qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambah kategori.");
    } finally {
      setCreatingCat(false);
    }
  }
  async function handleUpdateCategory(e: React.MouseEvent) {
    e.preventDefault();
    if (!txCatId || !editCatName.trim()) return;
    setUpdatingCat(true);
    try {
      const { error } = await supabase
        .from("categories")
        .update({ name: editCatName.trim() })
        .eq("id", txCatId);
      if (error) throw error;
      toast.success("Nama kategori berhasil diperbarui!");
      setCatList((prev) =>
        prev.map((c) => (c.id === txCatId ? { ...c, name: editCatName.trim() } : c))
      );
      setIsEditingCat(false);
      void qc.invalidateQueries({ queryKey: ["keuangan"] });
      void qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui kategori.");
    } finally {
      setUpdatingCat(false);
    }
  }


  const save = useOptimisticTx("Transaksi berhasil dicatat!", "Gagal mencatat transaksi.");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!txAmount || !txWalletId) return;
    save.mutate({
      family_id: me.family_id, member_id: me.id, wallet_id: txWalletId, to_wallet_id: null,
      category_id: txCatId || null, type: txType,
      amount: parseAmount(txAmount), fee: 0, date: txDate || toISODate(new Date()), note: txNote.trim(),
    } as NewTx);
    onClose();
  }

  return (
    <Sheet open={true} onClose={onClose} title="Catat Transaksi" className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px] !pb-3 overscroll-contain">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex rounded-full bg-sand/60 p-1">
          <button type="button" onClick={() => setTxType("expense")}
            className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${txType === "expense" ? "bg-terra text-white shadow-sm" : "text-muted"}`}>
            Pengeluaran
          </button>
          <button type="button" onClick={() => setTxType("income")}
            className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${txType === "income" ? "bg-sage text-white shadow-sm" : "text-muted"}`}>
            Pemasukan
          </button>
        </div>
        <Field label="Tanggal Transaksi">
          <TextInput required type="date" className={dateClass} value={txDate} onChange={(e) => setTxDate(e.target.value)} />
        </Field>
        <Field label="Nominal (Rp)">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="0"
            value={txAmount}
            onClick={() => setActiveKeyboard({ open: true, field: "amount" })}
            className="cursor-pointer"
          />
        </Field>

        <div className="space-y-2">
          <label className="block text-[14px] text-muted">
            Pilih Dompet / Akun
          </label>
        
          <CustomSelect
            value={txWalletId}
            onChange={(val) => {
              setTxWalletId(val);
            }}
            options={wallets.map((w) => ({
              value: String(w.id),
              label: w.name,
              sublabel: rpShort(
                walletBalances.find((i) => i.id === w.id)?.balance ?? 0
              ),
              color: w.color,
            }))}
          />
        </div>
        
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-muted">
              Kategori {txType === "income" ? "Pemasukan" : "Pengeluaran"}
            </label>
            <div className="flex items-center gap-2.5">
              {!isAddingCat && !isEditingCat && txCatId && (
                <button
                  type="button"
                  onClick={() => {
                    const current = catList.find((c) => c.id === txCatId);
                    setEditCatName(current?.name || "");
                    setIsEditingCat(true);
                  }}
                  className="text-[12px] font-medium text-muted hover:text-ink transition-colors"
                >
                  ✎ Ubah
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isAddingCat) {
                    setIsAddingCat(false);
                    setNewCatName("");
                  } else {
                    setIsAddingCat(true);
                    setIsEditingCat(false);
                    setNewCatName("");
                  }
                }}
                className="text-[12px] font-semibold text-terra hover:underline"
              >
                {isAddingCat ? "Batal" : "+ Tambah"}
              </button>
            </div>
          </div>
        
          {isAddingCat ? (
            <div className="flex gap-2">
              <TextInput
                autoFocus
                placeholder={txType === "income" ? "Nama kategori pemasukan baru..." : "Nama kategori baru..."}
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <Btn
                type="button"
                disabled={creatingCat || !newCatName.trim()}
                onClick={handleAddCategory}
                className="shrink-0 px-4"
              >
                {creatingCat ? "..." : "Simpan"}
              </Btn>
            </div>
          ) : isEditingCat ? (
            <div className="flex gap-2">
              <TextInput
                autoFocus
                placeholder="Ubah nama kategori..."
                value={editCatName}
                onChange={(e) => setEditCatName(e.target.value)}
              />
              <Btn
                type="button"
                variant="ghost"
                onClick={() => setIsEditingCat(false)}
                className="shrink-0 px-3"
              >
                Batal
              </Btn>
              <Btn
                type="button"
                disabled={updatingCat || !editCatName.trim()}
                onClick={handleUpdateCategory}
                className="shrink-0 px-4"
              >
                {updatingCat ? "..." : "Simpan"}
              </Btn>
            </div>
          ) : (
            <CustomSelect
              value={txCatId}
              onChange={setTxCatId}
              placeholder="Pilih Kategori..."
              options={catList
                .filter((c) => !c.kind || c.kind === txType)
                .map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
            />
          )}
        </div>

        <Field label="Catatan / Keperluan">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="Contoh: Belanja mingguan"
            value={txNote}
            onClick={() => setActiveKeyboard({ open: true, field: "note" })}
            className="cursor-pointer"
          />
        </Field>

        <CustomKeyboard
          open={activeKeyboard.open}
          mode={activeKeyboard.field === "amount" ? "numeric" : "text"}
          isCurrency={activeKeyboard.field === "amount"}
          title={activeKeyboard.field === "amount" ? "Nominal Transaksi" : "Keterangan"}
          value={activeKeyboard.field === "amount" ? txAmount : txNote}
          onChange={(val) => {
            if (activeKeyboard.field === "amount") setTxAmount(val);
            else setTxNote(val);
          }}
          onClose={() => setActiveKeyboard((prev) => ({ ...prev, open: false }))}
        />

        <Btn type="submit" className="w-full">Simpan Transaksi</Btn>
      </form>
    </Sheet>

        
        <Btn type="submit" className="w-full">Simpan Transaksi</Btn>
      </form>
    </Sheet>
  );
}

export function TransferSheet({ onClose, me, wallets, walletBalances }: {
  onClose: () => void; me: Me; wallets: Wallet[]; walletBalances: WalletBalance[];
}) {
  const [trFromId, setTrFromId] = useState(wallets[0]?.id ?? "");
  const [trToId, setTrToId] = useState(wallets[1]?.id ?? wallets[0]?.id ?? "");
  const [trDate, setTrDate] = useState(() => toISODate(new Date()));
  const [trAmount, setTrAmount] = useState("");
  const [trFee, setTrFee] = useState("0");
  const [trNote, setTrNote] = useState("");
  const save = useOptimisticTx("Transfer berhasil dicatat!", "Gagal memproses transfer.");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trFromId || !trToId || !trAmount) return;
    if (trFromId === trToId) { toast.error("Dompet asal dan tujuan harus berbeda."); return; }
    save.mutate({
      family_id: me.family_id, member_id: me.id, wallet_id: trFromId, to_wallet_id: trToId,
      category_id: null, type: "transfer", amount: amountOf(trAmount), fee: amountOf(trFee),
      date: trDate || toISODate(new Date()), note: trNote.trim() || "Transfer antar dompet",
    } as NewTx);
    onClose();
  }

  return (
    <Sheet open={true} onClose={onClose} title="Transfer Antar Dompet" className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px] !pb-3 overscroll-contain">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Tanggal Transfer">
          <TextInput required type="date" className={dateClass} value={trDate} onChange={(e) => setTrDate(e.target.value)} />
        </Field>
        <Field label="Dari Dompet">
          <Select value={trFromId} onChange={(e) => setTrFromId(e.target.value)}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name} ({rpShort(walletBalances.find((i) => i.id === w.id)?.balance ?? 0)})</option>
            ))}
          </Select>
        </Field>
        <Field label="Ke Dompet">
          <Select value={trToId} onChange={(e) => setTrToId(e.target.value)}>
            {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </Field>
        <Field label="Nominal Transfer (Rp)">
          <TextInput
            required
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={trAmount}
            onChange={(e) => setTrAmount(fmtAmountInput(e.target.value))}
          />
        </Field>
        <Field label="Biaya Admin (opsional)">
          <TextInput
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={trFee}
            onChange={(e) => setTrFee(fmtAmountInput(e.target.value))}
          />
        </Field>

        <Field label="Catatan">
          <TextInput placeholder="Contoh: Isi saldo dompet harian" value={trNote} onChange={(e) => setTrNote(e.target.value)} />
        </Field>
        <Btn type="submit" className="w-full">Kirim Transfer</Btn>
      </form>
    </Sheet>
  );
}
