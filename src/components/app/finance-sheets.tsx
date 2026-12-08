import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { applyOptimisticTx } from "@/lib/finance-optimistic";
import { rpShort, toISODate } from "@/lib/format";
import type { Category, Tx, Wallet } from "@/lib/data";
import { Btn, Field, Select, Sheet, TextInput } from "@/components/app/ui";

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
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [txDate, setTxDate] = useState(() => toISODate(new Date()));
  const [txAmount, setTxAmount] = useState("");
  const [txWalletId, setTxWalletId] = useState(wallets[0]?.id ?? "");
  const [txCatId, setTxCatId] = useState(categories[0]?.id ?? "");
  const [txNote, setTxNote] = useState("");
  const save = useOptimisticTx("Transaksi berhasil dicatat!", "Gagal mencatat transaksi.");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!txAmount || !txWalletId) return;
    save.mutate({
      family_id: me.family_id, member_id: me.id, wallet_id: txWalletId, to_wallet_id: null,
      category_id: txType === "expense" ? txCatId || null : null, type: txType,
      amount: amountOf(txAmount), fee: 0, date: txDate || toISODate(new Date()), note: txNote.trim(),
    } as NewTx);
    onClose();
  }

  return (
    <Sheet open={true} onClose={onClose} title="Catat Transaksi">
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
          <TextInput required type="number" placeholder="0" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} />
        </Field>
        <Field label="Pilih Dompet / Akun">
          <Select value={txWalletId} onChange={(e) => setTxWalletId(e.target.value)}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name} ({rpShort(walletBalances.find((i) => i.id === w.id)?.balance ?? 0)})</option>
            ))}
          </Select>
        </Field>
        {txType === "expense" && categories.length > 0 && (
          <Field label="Kategori">
            <Select value={txCatId} onChange={(e) => setTxCatId(e.target.value)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Catatan / Keperluan">
          <TextInput placeholder="Contoh: Belanja mingguan" value={txNote} onChange={(e) => setTxNote(e.target.value)} />
        </Field>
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
    <Sheet open={true} onClose={onClose} title="Transfer Antar Dompet">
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
          <TextInput required type="number" placeholder="0" value={trAmount} onChange={(e) => setTrAmount(e.target.value)} />
        </Field>
        <Field label="Biaya Admin (jika ada)">
          <TextInput type="number" placeholder="0" value={trFee} onChange={(e) => setTrFee(e.target.value)} />
        </Field>
        <Field label="Catatan">
          <TextInput placeholder="Contoh: Isi saldo dompet harian" value={trNote} onChange={(e) => setTrNote(e.target.value)} />
        </Field>
        <Btn type="submit" className="w-full">Kirim Transfer</Btn>
      </form>
    </Sheet>
  );
}
