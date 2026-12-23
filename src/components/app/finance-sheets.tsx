import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { applyOptimisticTx } from "@/lib/finance-optimistic";
import { rpShort, toISODate, parseAmount, fmtAmountInput } from "@/lib/format";
import type { Category, Tx, Wallet } from "@/lib/data";
import type { ReactNode } from "react";
import { Btn, CustomSelect, Select, TextInput } from "@/components/app/ui";

type NewTx = Omit<Tx, "id" | "created_at"> & Partial<Pick<Tx, "id" | "created_at">>;
type Me = { id: string; family_id: string };
type WalletBalance = { id: string; balance: number };

// Gaya ringkas & seragam untuk formulir di menu catat cepat
const labelClass = "block select-none text-[12px] font-medium text-ink/60";
const inputClass = "h-10 bg-surface px-3.5 text-[13px]";
const dateClass = `${inputClass} block appearance-none text-left leading-[2.5rem] min-w-0 [&::-webkit-date-and-time-value]:text-left`;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

function AmountInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <span className="relative block">
      <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-medium text-ink/50">Rp</span>
      <TextInput
        placeholder="0"
        value={value}
        inputMode="numeric"
        onChange={(e) => onChange(fmtAmountInput(e.target.value))}
        className="h-12 bg-surface pl-10 pr-3.5 text-[20px] font-semibold tabular-nums tracking-[-0.01em]"
      />
    </span>
  );
}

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

export function CatatForm({ onDone, type: txType, me, wallets, categories, walletBalances }: {
  onDone: () => void; type: "expense" | "income"; me: Me; wallets: Wallet[]; categories: Category[]; walletBalances: WalletBalance[];
}) {
  const qc = useQueryClient();
  const [txDate, setTxDate] = useState(() => toISODate(new Date()));
  const [txAmount, setTxAmount] = useState("");
  const [txWalletId, setTxWalletId] = useState(wallets[0]?.id ?? "");
  const [txCatId, setTxCatId] = useState(categories[0]?.id ?? "");
  const [txNote, setTxNote] = useState("");

  // Kategori Baru / Edit Kategori
  const [catList, setCatList] = useState(categories);
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);
  const [isEditingCat, setIsEditingCat] = useState(false);
  const [editCatName, setEditCatName] = useState("");
  const [updatingCat, setUpdatingCat] = useState(false);

  const DEFAULT_INCOME_CATS = [
    { id: "inc-gaji", name: "Gaji", kind: "income", budget: 0, family_id: me.family_id },
    { id: "inc-bonus", name: "Bonus", kind: "income", budget: 0, family_id: me.family_id },
    { id: "inc-transfer", name: "Transfer", kind: "income", budget: 0, family_id: me.family_id },
  ];

  useEffect(() => {
    const hasIncomeCats = categories.some((c) => c.kind === "income");
    if (!hasIncomeCats) {
      setCatList([...categories, ...DEFAULT_INCOME_CATS]);
    } else {
      setCatList(categories);
    }
  }, [categories]);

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
      family_id: me.family_id,
      member_id: me.id,
      wallet_id: txWalletId,
      to_wallet_id: null,
      category_id: txCatId || null,
      type: txType,
      amount: parseAmount(txAmount),
      fee: 0,
      date: txDate || toISODate(new Date()),
      note: txNote.trim(),
    } as NewTx);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
        <Field label="Nominal">
          <AmountInput value={txAmount} onChange={setTxAmount} />
        </Field>

        <div className="space-y-1.5">
          <div className={labelClass}>Dompet</div>
          <CustomSelect
            value={txWalletId}
            onChange={setTxWalletId}
            buttonClassName={inputClass}
            options={wallets.map((w) => ({
              value: String(w.id),
              label: w.name,
              sublabel: rpShort(walletBalances.find((i) => i.id === w.id)?.balance ?? 0),
              color: w.color,
            }))}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={labelClass}>Kategori</span>
            <div className="flex items-center gap-3">
              {!isAddingCat && !isEditingCat && txCatId && (
                <button
                  type="button"
                  onClick={() => {
                    const current = catList.find((c) => c.id === txCatId);
                    setEditCatName(current?.name || "");
                    setIsEditingCat(true);
                  }}
                  className="text-[12px] font-medium text-ink/60"
                >
                  Ubah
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
                className="text-[12px] font-medium text-terra"
              >
                {isAddingCat ? "Batal" : "Tambah"}
              </button>
            </div>
          </div>

          {isAddingCat ? (
            <div className="flex gap-2">
              <TextInput
                placeholder="Nama kategori baru"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className={inputClass}
              />
              <Btn
                type="button"
                disabled={creatingCat || !newCatName.trim()}
                onClick={handleAddCategory}
                className="shrink-0 h-11 px-4 text-[13px]"
              >
                {creatingCat ? "..." : "Simpan"}
              </Btn>
            </div>
          ) : isEditingCat ? (
            <div className="flex gap-2">
              <TextInput
                placeholder="Nama kategori"
                value={editCatName}
                onChange={(e) => setEditCatName(e.target.value)}
                className={inputClass}
              />
              <Btn
                type="button"
                variant="ghost"
                onClick={() => setIsEditingCat(false)}
                className="shrink-0 h-11 px-2 text-[13px]"
              >
                Batal
              </Btn>
              <Btn
                type="button"
                disabled={updatingCat || !editCatName.trim()}
                onClick={handleUpdateCategory}
                className="shrink-0 h-11 px-4 text-[13px]"
              >
                {updatingCat ? "..." : "Simpan"}
              </Btn>
            </div>
          ) : (
            <CustomSelect
              value={txCatId}
              onChange={setTxCatId}
              placeholder="Pilih kategori"
              buttonClassName={inputClass}
              options={catList
                .filter((c) => !c.kind || c.kind === txType)
                .map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
            />
          )}
        </div>

        <Field label="Tanggal">
          <TextInput
            required
            type="date"
            className={dateClass}
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
          />
        </Field>

        <Field label="Catatan">
          <TextInput
            placeholder="Contoh: belanja mingguan"
            value={txNote}
            onChange={(e) => setTxNote(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Btn type="submit" className="w-full !mt-4">Simpan</Btn>
    </form>
  );
}

export function TransferForm({ onDone, me, wallets, walletBalances }: {
  onDone: () => void; me: Me; wallets: Wallet[]; walletBalances: WalletBalance[];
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
    if (trFromId === trToId) {
      toast.error("Dompet asal dan tujuan harus berbeda.");
      return;
    }
    save.mutate({
      family_id: me.family_id,
      member_id: me.id,
      wallet_id: trFromId,
      to_wallet_id: trToId,
      category_id: null,
      type: "transfer",
      amount: amountOf(trAmount),
      fee: amountOf(trFee),
      date: trDate || toISODate(new Date()),
      note: trNote.trim() || "Transfer antar dompet",
    } as NewTx);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
        <Field label="Nominal">
          <AmountInput value={trAmount} onChange={setTrAmount} />
        </Field>

        <Field label="Dari dompet">
          <Select className={inputClass} value={trFromId} onChange={(e) => setTrFromId(e.target.value)}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({rpShort(walletBalances.find((i) => i.id === w.id)?.balance ?? 0)})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Ke dompet">
          <Select className={inputClass} value={trToId} onChange={(e) => setTrToId(e.target.value)}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
        </Field>

        <Field label="Biaya admin (opsional)">
          <TextInput
            placeholder="0"
            value={trFee}
            inputMode="numeric"
            onChange={(e) => setTrFee(fmtAmountInput(e.target.value))}
            className={inputClass}
          />
        </Field>

        <Field label="Tanggal">
          <TextInput
            required
            type="date"
            className={dateClass}
            value={trDate}
            onChange={(e) => setTrDate(e.target.value)}
          />
        </Field>

        <Field label="Catatan">
          <TextInput
            placeholder="Contoh: isi saldo dompet harian"
            value={trNote}
            onChange={(e) => setTrNote(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Btn type="submit" className="w-full !mt-4">Simpan</Btn>
    </form>
  );
}
