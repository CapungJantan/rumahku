import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { fmtAmountInput, parseAmount, rp, shortDate, toISODate } from "@/lib/format";
import { Btn, Card, Field, Screen, Select, Sheet, TextInput } from "@/components/app/ui";
import { Money } from "@/components/app/money";

export const Route = createFileRoute("/_authenticated/cicilan")({
  head: () => ({ meta: [{ title: "Cicilan · Rumahku" }] }),
  component: CicilanPage,
});

const db = supabase as unknown as SupabaseClient;
type Item = {
  id: string; name: string; amount: number; wallet_id: string | null;
  start_date: string; start_count: number; paid_count: number; tenor: number | null;
};

/** Bulan ke depan dari tanggal awal, dibatasi ke akhir bulan (sama dengan Postgres). */
function nextDue(i: Item) {
  const [y, m, d] = i.start_date.split("-").map(Number) as [number, number, number];
  const month = m - 1 + i.paid_count - i.start_count;
  return toISODate(new Date(y, month, Math.min(d, new Date(y, month + 1, 0).getDate())));
}

function CicilanPage() {
  const qc = useQueryClient();
  const { data: fin } = useQuery(financeQuery());
  const { data: list = [], isLoading, error } = useQuery({
    queryKey: ["keuangan", "cicilan"],
    queryFn: async () => {
      const { data, error } = await db.from("installments").select("*").order("created_at");
      if (error) throw error;
      return data as Item[];
    },
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<null | { id?: string; name: string; amount: string; wallet: string; due: string; oldDue?: string; tenor: string | null }>(null);
  const [busy, setBusy] = useState(false);
  const wallets = fin?.walletBalances ?? [];
  const today = toISODate(new Date());

  const process = async () => {
    const { data, error } = await db.rpc("process_installments");
    if (error) return void toast.error("Gagal memproses cicilan jatuh tempo");
    if (data) toast.success(`${data} pembayaran cicilan dipotong`);
    await qc.invalidateQueries();
  };
  useEffect(() => { void process(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!form) return;
    const amount = parseAmount(form.amount);
    if (!form.name.trim() || !amount || !form.wallet || !form.due) return void toast.error("Lengkapi nama, nominal, dompet, dan tanggal");
    if (form.tenor !== null && !Number(form.tenor)) return void toast.error("Isi berapa bulan");
    const paid = list.find((i) => i.id === form.id)?.paid_count ?? 0;
    if (form.tenor !== null && Number(form.tenor) < paid) return void toast.error(`Sudah dibayar ${paid} kali`);
    const dateChanged = form.due !== form.oldDue;
    if (dateChanged && form.due < today) return void toast.error("Jatuh tempo tidak boleh sebelum hari ini");
    const current = list.find((i) => i.id === form.id);
    const row = {
      name: form.name.trim(), amount, wallet_id: form.wallet, tenor: Number(form.tenor) || null,
      ...(dateChanged && { start_date: form.due, start_count: current?.paid_count ?? 0 }),
    };
    setBusy(true);
    const { error } = form.id ? await db.from("installments").update(row).eq("id", form.id) : await db.from("installments").insert(row);
    setBusy(false);
    if (error) return void toast.error("Gagal menyimpan cicilan");
    setForm(null);
    await process();
  };

  const remove = async (i: Item) => {
    if (!window.confirm(`Hapus cicilan ${i.name}? Riwayat pembayaran tetap tersimpan.`)) return;
    const { error } = await db.from("installments").delete().eq("id", i.id);
    if (error) return void toast.error("Gagal menghapus");
    await qc.invalidateQueries({ queryKey: ["keuangan", "cicilan"] });
  };

  const edit = (i: Item) => setForm({ id: i.id, name: i.name, amount: fmtAmountInput(String(i.amount)), wallet: i.wallet_id ?? "", due: nextDue(i), oldDue: nextDue(i), tenor: i.tenor ? String(i.tenor) : null });

  return (
    <Screen className="pt-4">
      <header className="flex items-center gap-3">
        <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold text-ink">Cicilan</h1>
          <p className="text-[12px] text-muted">Cicilan & tagihan rutin bulanan</p>
        </div>
      </header>

      {error && <Card><p className="text-[13px] text-terra">Cicilan gagal dimuat. Coba buka ulang halaman.</p></Card>}
      {!isLoading && !error && !list.length && <Card><p className="text-[13px] text-muted">Belum ada cicilan. Tambahkan tagihan rutin pertama Anda.</p></Card>}

      {list.map((i) => {
        const done = i.tenor !== null && i.paid_count >= i.tenor;
        const wallet = wallets.find((w) => w.id === i.wallet_id);
        const late = !done && nextDue(i) <= today;
        return (
          <div key={i.id}>
            <button type="button" aria-expanded={selected === i.id} onClick={() => setSelected(selected === i.id ? null : i.id)} className="w-full text-left bg-surface border border-line rounded-[20px] p-3.5">
              <div className="flex justify-between gap-3">
                <span className="font-semibold text-ink text-[14px] truncate">{i.name}</span>
                <span className="font-semibold text-terra text-[14px]"><Money value={i.amount} /></span>
              </div>
              <p className="text-[12px] text-muted mt-1">
                {done ? "Lunas" : `Jatuh tempo ${shortDate(new Date(`${nextDue(i)}T00:00:00`))}`}, {wallet?.name ?? "dompet belum dipilih"}
                {i.tenor ? `, ${i.paid_count}/${i.tenor} kali` : ""}
              </p>
              {late && <p className="text-[12px] text-terra mt-1">Belum terpotong: periksa saldo atau dompet</p>}
            </button>
            {selected === i.id && (
              <div className="flex gap-2 mt-1.5">
                <Btn variant="secondary" className="flex-1" onClick={() => edit(i)}><Pencil size={16} /> Edit</Btn>
                <Btn variant="soft" className="flex-1" onClick={() => void remove(i)}><Trash2 size={16} /> Hapus</Btn>
              </div>
            )}
          </div>
        );
      })}

      <Btn className="w-full" onClick={() => setForm({ name: "", amount: "", wallet: "", due: today, tenor: null })}><Plus size={18} /> Tambah cicilan</Btn>

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit cicilan" : "Tambah cicilan"}>
        {form && (
          <div className="space-y-2.5">
            <Field label="Nama"><TextInput value={form.name} placeholder="Cicilan motor" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Nominal per bulan"><TextInput inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: fmtAmountInput(e.target.value) })} /></Field>
            <Field label="Potong dari dompet">
              <Select value={form.wallet} onChange={(e) => setForm({ ...form, wallet: e.target.value })}>
                <option value="">Pilih dompet</option>
                {wallets.map((w) => <option key={w.id} value={w.id}>{w.name} ({rp(w.balance)})</option>)}
              </Select>
            </Field>
            <Field label="Jatuh tempo berikutnya"><TextInput type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></Field>
            <Field as="div" label="Jumlah kali bayar">
              <div className="flex gap-2">
                <Btn type="button" className="flex-1" aria-pressed={form.tenor !== null} variant={form.tenor !== null ? "primary" : "secondary"} onClick={() => setForm({ ...form, tenor: form.tenor ?? "" })}>Berapa bulan</Btn>
                <Btn type="button" className="flex-1" aria-pressed={form.tenor === null} variant={form.tenor === null ? "primary" : "secondary"} onClick={() => setForm({ ...form, tenor: null })}>Rutin</Btn>
              </div>
            </Field>
            {form.tenor !== null && (
              <Field label="Berapa bulan"><TextInput inputMode="numeric" placeholder="12" value={form.tenor} onChange={(e) => setForm({ ...form, tenor: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></Field>
            )}
            <Btn className="w-full" disabled={busy} onClick={() => void save()}>Simpan</Btn>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
