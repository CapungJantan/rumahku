import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus, Wallet as WalletIcon, Trash2, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, type getFinance } from "@/lib/finance.functions";
import { debtsQuery, debtRemaining, nextDue, type Debt } from "@/lib/debts";
import { fmtAmountInput, parseAmount, parseDate, rp, shortDate, toISODate } from "@/lib/format";
import { walletHint } from "@/lib/wallet";
import { Btn, Card, Field, Screen, Select, Sheet, TextInput } from "@/components/app/ui";
import { Bar, DebtSummary, card, full, percent, short } from "@/components/app/debt-summary";
import { Money } from "@/components/app/money";

export const Route = createFileRoute("/_authenticated/utang")({
  head: () => ({
    meta: [
      { title: "Utang & Piutang · Ruma" },
      { name: "description", content: "Sisa hutang dan piutang keluarga, lengkap dengan cicilan dan jatuh tempo." },
      { property: "og:title", content: "Utang & Piutang · Ruma" },
      { property: "og:description", content: "Sisa hutang dan piutang keluarga, lengkap dengan cicilan dan jatuh tempo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UtangPage,
});

const dateClass = "block appearance-none min-w-0";

function UtangPage() {
  const qc = useQueryClient();
  const { data: list = [], isLoading } = useQuery(debtsQuery());
  const { data: fin } = useQuery(financeQuery());
  const [open, setOpen] = useState(false);
  const [payFor, setPayFor] = useState<Debt | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const isParent = fin?.me.role === "parent";
  const today = toISODate(new Date());

  const hutang = list.filter((d) => d.direction !== "piutang");
  const piutang = list.filter((d) => d.direction === "piutang");
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["keuangan"] }); void qc.invalidateQueries({ queryKey: ["beranda"] }); };

  async function remove(d: Debt) {
    if (!confirm(`Hapus catatan ${d.party}? Transaksi dompet yang sudah tercatat tidak ikut terhapus.`)) return;
    const { data, error } = await supabase.from("debts").delete().eq("id", d.id).select("id");
    if (error || !data?.length) { toast.error("Gagal menghapus catatan."); return; }
    toast.success("Catatan dihapus.");
    refresh();
  }

  const item = (d: Debt) => {
    const total = Number(d.total), paid = Number(d.paid);
    const pct = percent(paid, total);
    const isP = d.direction === "piutang";
    const due = nextDue(d, today);
    const expanded = openId === d.id;
    return (
      <section key={d.id} className={card}>
        <button type="button" aria-expanded={expanded} onClick={() => setOpenId(expanded ? null : d.id)} className="block w-full space-y-2 text-left">
          <span className="flex justify-between gap-2 text-[13px] font-bold">
            <span className="min-w-0 break-words">{d.party}</span>
            <span className="shrink-0">{short(debtRemaining(d))}</span>
          </span>
          <Bar pct={pct} tone={isP ? "sage" : "terra"} />
          <span className="flex justify-between gap-2 text-[12px]">
            <span>{pct}% lunas dari {short(total)}</span>
            {due && <span className="shrink-0">tempo {shortDate(parseDate(due))}</span>}
          </span>
        </button>
        {expanded && (
          <div className="mt-2 space-y-2 border-t border-line pt-2 text-[12px] text-muted">
            <div>
              {d.borrowed_on && <div>Dicatat {shortDate(parseDate(d.borrowed_on))}</div>}
              {d.installment_count > 0 && <div>Cicilan {d.installment_paid}/{d.installment_count} · {full(Number(d.installment))}/bln</div>}
              {d.due_date && <div>Pengingat H-{d.remind_days}</div>}
              {d.note && <div>Ket: {d.note}</div>}
            </div>
            {isParent && (
              <div className="flex items-center gap-2">
                {debtRemaining(d) > 0 && (
                  <Btn variant="secondary" className="!h-10 !px-4 text-[13px]" onClick={() => setPayFor(d)}>
                    <WalletIcon size={16} className="mr-2 inline" /> {isP ? "Terima" : "Bayar"}
                  </Btn>
                )}
                <button type="button" onClick={() => remove(d)} aria-label={`Hapus ${d.party}`} className="ml-auto flex h-10 w-10 items-center justify-center rounded-full bg-sand"><Trash2 size={16} /></button>
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="mx-auto">
      <Screen className="space-y-2 pt-4">
        <div className="flex items-center gap-2">
          <Link to="/keuangan" aria-label="Kembali" className="flex h-10 w-6 shrink-0 items-center text-ink"><ArrowLeft size={18} /></Link>
          <h1 className="min-w-0 flex-1 text-[18px] font-bold leading-tight">Kelola hutang</h1>
          {isParent && <button type="button" aria-label="Tambah hutang atau piutang" onClick={() => setOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-terra"><Plus size={18} /></button>}
        </div>

        {isLoading ? (
          <p className="py-6 text-center text-[13px] text-muted">Memuat…</p>
        ) : list.length === 0 ? (
          <Card className="border border-line bg-surface p-6 text-center text-[13px] text-muted">Belum ada catatan hutang atau piutang.</Card>
        ) : (
          <>
            <DebtSummary list={list} />

            {hutang.map(item)}

            {piutang.length > 0 && (
              <>
                <h2 className="pt-2 text-[13px] font-bold">Piutang</h2>
                {piutang.map(item)}
              </>
            )}
          </>
        )}
      </Screen>

      {open && fin && <AddDebtSheet onClose={() => setOpen(false)} fin={fin} onDone={refresh} />}
      {payFor && fin && <PaySheet debt={payFor} fin={fin} onClose={() => setPayFor(null)} onDone={refresh} />}
    </div>
  );
}

type Fin = NonNullable<Awaited<ReturnType<typeof getFinance>>>;

function AddDebtSheet({ onClose, fin, onDone }: { onClose: () => void; fin: Fin; onDone: () => void }) {
  const [dir, setDir] = useState<"hutang" | "piutang">("hutang");
  const [party, setParty] = useState("");
  const [total, setTotal] = useState("");
  const [paid, setPaid] = useState("");
  const [inst, setInst] = useState("");
  const [instCount, setInstCount] = useState("");
  const [instPaid, setInstPaid] = useState("");
  const [borrowed, setBorrowed] = useState("");
  const [due, setDue] = useState("");
  const [remind, setRemind] = useState("3");
  const [wallet, setWallet] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const isP = dir === "piutang";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = parseAmount(total);
    if (!party.trim() || t <= 0) { toast.error("Isi nama pihak dan total."); return; }
    if (!wallet) { toast.error("Pilih dompet atau pilih \"Tidak\"."); return; }
    setBusy(true);
    const { error } = await supabase.from("debts").insert({
      family_id: fin.me.family_id, direction: dir, party: party.trim(), total: t, paid: Math.min(parseAmount(paid), t),
      installment: parseAmount(inst), installment_count: Number(instCount) || 0, installment_paid: Number(instPaid) || 0,
      borrowed_on: borrowed || null, due_date: due || null, remind_days: Number(remind) || 0, note: note.trim(),
    });
    if (!error && wallet !== "none") {
      const r = await supabase.from("transactions").insert({
        family_id: fin.me.family_id, member_id: fin.me.id, wallet_id: wallet, type: isP ? "expense" : "income",
        amount: t, date: borrowed || toISODate(new Date()), note: isP ? `Pinjamkan ke ${party.trim()}` : `Pinjaman dari ${party.trim()}`,
      });
      if (r.error) toast.error("Catatan tersimpan, tapi gagal mencatat ke dompet.");
    }
    setBusy(false);
    if (error) { toast.error(error.message.includes("row-level") ? "Hanya orang tua yang bisa menambah." : error.message); return; }
    toast.success("Catatan ditambahkan!");
    onDone(); onClose();
  }

  return (
    <Sheet open onClose={onClose} title="Utang Piutang">
      <form onSubmit={submit} className="space-y-2 pt-1">
        {/* Pilihan Chip Utang / Piutang */}
        <div className="flex rounded-full bg-sand/60 p-1 border border-line/60">
          <button
            type="button"
            onClick={() => setDir("hutang")}
            className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
              dir === "hutang"
                ? "bg-terra text-white shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Utang
          </button>
          <button
            type="button"
            onClick={() => setDir("piutang")}
            className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
              dir === "piutang"
                ? "bg-terra text-white shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Piutang
          </button>
        </div>
    
        <Field label="Nama pihak">
          <TextInput placeholder="Nama orang / bank" value={party} onChange={(e) => setParty(e.target.value)} />
        </Field>

        <Field label="Total">
          <span className="flex items-center justify-end gap-2">
            <span aria-hidden className="text-[13px] text-muted">Rp</span>
            <TextInput inputMode="numeric" placeholder="0" className="!text-[17px] placeholder:!text-[17px] font-semibold" value={total} onChange={(e) => setTotal(fmtAmountInput(e.target.value))} />
          </span>
        </Field>

        <Field label={isP ? "Sudah diterima" : "Sudah terbayar"}>
          <TextInput inputMode="numeric" placeholder="0" value={paid} onChange={(e) => setPaid(e.target.value)} />
        </Field>

        <Field label="Cicilan per bulan">
          <TextInput inputMode="numeric" placeholder="0" value={inst} onChange={(e) => setInst(e.target.value)} />
        </Field>

        <Field as="div" label="Cicilan ke" icon={ListChecks}>
          <span className="flex items-center justify-end gap-2">
            <span className="w-12"><TextInput aria-label="Cicilan yang sudah dibayar" inputMode="numeric" placeholder="0" value={instPaid} onChange={(e) => setInstPaid(e.target.value)} /></span>
            <span className="text-[13px] text-muted">dari</span>
            <span className="w-12"><TextInput aria-label="Total cicilan" inputMode="numeric" placeholder="20" value={instCount} onChange={(e) => setInstCount(e.target.value)} /></span>
          </span>
        </Field>

        <Field as="div" label="Jatuh tempo">
          <span className="flex items-center justify-end gap-2">
            <TextInput aria-label={isP ? "Jatuh tempo tagih" : "Jatuh tempo bayar"} type="date" className={dateClass} value={due} onChange={(e) => setDue(e.target.value)} />
            <span className="flex shrink-0 items-center rounded-full bg-surface px-2 text-[12px] font-medium text-terra">
              H-
              <input aria-label="Ingatkan berapa hari sebelumnya" inputMode="numeric" value={remind} onChange={(e) => setRemind(e.target.value)} className="h-7 w-6 bg-transparent !text-[12px] outline-none" />
            </span>
          </span>
        </Field>

        <Field label={isP ? "Dari dompet" : "Masuk ke"}>
          <Select value={wallet} onChange={(e) => setWallet(e.target.value)}>
            <option value="">Pilih dulu</option>
            <option value="none">Tidak (sudah dicatat)</option>
            {fin.walletBalances.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </Field>
    
        <p className="px-4 text-[11px] text-muted">
          Pilih "Tidak" untuk pinjaman lama supaya saldo tidak tercatat dua kali.
        </p>
    
        <Field label="Catatan (opsional)">
          <TextInput placeholder="Tulis di sini" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
    
        {/* Tombol Batal & Simpan Berdampingan */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="w-full h-11 rounded-full border border-line bg-sand/50 text-ink text-[13px] font-semibold hover:bg-sand transition-colors disabled:opacity-50"
          >
            Batal
          </button>
          <Btn type="submit" disabled={busy} className="w-full !h-11">
            {busy ? "Menyimpan…" : "Simpan"}
          </Btn>
        </div>
      </form>
    </Sheet>
  );
}

function PaySheet({ debt, fin, onClose, onDone }: { debt: Debt; fin: Fin; onClose: () => void; onDone: () => void }) {
  const isP = debt.direction === "piutang";
  const [amount, setAmount] = useState(String(Number(debt.installment) || debtRemaining(debt)));
  const [wallet, setWallet] = useState(fin.walletBalances[0]?.id ?? "");
  const [date, setDate] = useState(toISODate(new Date()));
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const a = Math.min(parseAmount(amount), debtRemaining(debt));
    if (a <= 0 || !wallet) return;
    setBusy(true);
    const tx = await supabase.from("transactions").insert({
      family_id: fin.me.family_id, member_id: fin.me.id, wallet_id: wallet, type: isP ? "income" : "expense",
      amount: a, date, note: isP ? `Terima piutang ${debt.party}` : `Bayar hutang ${debt.party}`,
    });
    if (tx.error) { setBusy(false); toast.error("Gagal mencatat ke dompet."); return; }
    const { error } = await supabase.from("debts").update({
      paid: Number(debt.paid) + a,
      installment_paid: debt.installment_count > 0 ? Math.min(debt.installment_count, debt.installment_paid + 1) : debt.installment_paid,
    }).eq("id", debt.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(isP ? "Pembayaran diterima!" : "Pembayaran dicatat!");
    onDone(); onClose();
  }

  return (
    <Sheet open onClose={onClose} title={`${isP ? "Terima dari" : "Bayar ke"} ${debt.party}`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[12px] text-muted">Sisa <Money value={debtRemaining(debt)} /></p>
        <Field label="Nominal (Rp)"><TextInput inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtAmountInput(e.target.value))} /></Field>
        <Field label={isP ? "Masuk ke dompet" : "Bayar dari dompet"}>
          <Select value={wallet} onChange={(e) => setWallet(e.target.value)}>
            {fin.walletBalances.map((w) => <option key={w.id} value={w.id}>{w.name} ({walletHint(w)})</option>)}
          </Select>
        </Field>
        <Field label="Tanggal"><TextInput type="date" className={dateClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Btn type="submit" disabled={busy} className="w-full">{busy ? "Menyimpan…" : isP ? "Terima" : "Bayar"}</Btn>
      </form>
    </Sheet>
  );
}
