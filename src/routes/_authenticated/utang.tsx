import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, Plus, Wallet as WalletIcon, Trash2, Users, ChevronDown, CalendarClock, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery, type getFinance } from "@/lib/finance.functions";
import { debtsQuery, debtRemaining, debtTotals, addMonths, type Debt } from "@/lib/debts";
import { fmtAmountInput, parseAmount, rp, shortDate, toISODate } from "@/lib/format";
import { walletHint } from "@/lib/wallet";
import { Btn, Card, Field, ProgressBar, Screen, Select, Sheet, TextInput } from "@/components/app/ui";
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
  const [showParty, setShowParty] = useState(false);
  const [filter, setFilter] = useState<"all" | "hutang" | "piutang">("all");
  const totals = useMemo(() => debtTotals(list), [list]);
  const hutang = list.filter((d) => d.direction !== "piutang");
  const piutang = list.filter((d) => d.direction === "piutang");
  const isParent = fin?.me.role === "parent";

  const byParty = useMemo(() => {
    const m = new Map<string, { hutang: number; piutang: number }>();
    for (const d of list) {
      const cur = m.get(d.party) ?? { hutang: 0, piutang: 0 };
      if (d.direction === "piutang") cur.piutang += debtRemaining(d); else cur.hutang += debtRemaining(d);
      m.set(d.party, cur);
    }
    return [...m.entries()];
  }, [list]);

  const refresh = () => { void qc.invalidateQueries({ queryKey: ["keuangan"] }); void qc.invalidateQueries({ queryKey: ["beranda"] }); };

  async function remove(d: Debt) {
    if (!confirm(`Hapus catatan ${d.party}? Transaksi dompet yang sudah tercatat tidak ikut terhapus.`)) return;
    const { data, error } = await supabase.from("debts").delete().eq("id", d.id).select("id");
    if (error || !data?.length) { toast.error("Gagal menghapus catatan."); return; }
    toast.success("Catatan dihapus.");
    refresh();
  }

  const Item = ({ d }: { d: Debt }) => {
    const total = Number(d.total), paid = Number(d.paid);
    const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
    const isP = d.direction === "piutang";
    return (
      <Card className="p-4 bg-surface border border-line space-y-2">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[14px] font-semibold text-ink">{d.party}</span>
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${isP ? "bg-sage/15 text-sage" : "bg-terra/10 text-terra"}`}>{isP ? "Piutang" : "Hutang"}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-[16px] font-semibold text-ink">Sisa <Money value={debtRemaining(d)} /></span>
          <span className="text-[11px] text-muted">dari <Money value={total} /></span>
        </div>
        <ProgressBar pct={pct} tone={isP ? "sage" : "terra"} />
        <div className="text-[12px] text-muted space-y-0.5">
          {d.borrowed_on && <div>Dicatat {shortDate(new Date(d.borrowed_on))}</div>}
          <div>{isP ? "Diterima" : "Terbayar"}: <Money value={paid} /> ({pct}%)</div>
          {d.installment_count > 0 && <div>Cicilan {d.installment_paid}/{d.installment_count} · <Money value={Number(d.installment)} />/bln</div>}
          {d.due_date && <div className="flex items-center gap-1"><CalendarClock size={13} /> {isP ? "Tagih" : "Bayar"} {shortDate(new Date(d.due_date))} · ingat H-{d.remind_days}</div>}
          {d.note && <div>Ket: {d.note}</div>}
        </div>
        {isParent && (
          <div className="flex items-center gap-2 pt-1">
            {debtRemaining(d) > 0 && (
              <Btn variant="secondary" className="!h-9 !px-4 text-[13px]" onClick={() => setPayFor(d)}>
                <WalletIcon size={15} className="mr-2 inline" /> {isP ? "Terima" : "Bayar"}
              </Btn>
            )}
            <button onClick={() => remove(d)} aria-label={`Hapus ${d.party}`} className="ml-auto w-8 h-8 rounded-full bg-sand/60 text-muted flex items-center justify-center"><Trash2 size={15} /></button>
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="mx-auto">
      <Screen className="space-y-4">
        <div className="sticky top-16 z-20 -mx-4 px-4 py-2 bg-bg flex items-center gap-2">
          <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold text-ink leading-tight">Utang & Piutang</h1>
            <p className="text-[12px] text-muted truncate">Sisa hutang & piutang, dengan cicilan & jatuh tempo</p>
          </div>
          {isParent && <Btn className="!h-10 !px-4 text-[13px] shrink-0" onClick={() => setOpen(true)}><Plus size={15} className="mr-1 inline" />Tambah</Btn>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setFilter((cur) => (cur === "hutang" ? "all" : "hutang"))}
            className="text-left w-full focus:outline-none"
          >
            <Card
              className={`p-4 border ring-2 transition-colors ${
                filter === "hutang"
                  ? "border-terra ring-terra/30 bg-terra/5"
                  : "border-line ring-transparent bg-surface"
              }`}
            >
              <div className="flex items-center justify-between h-5 gap-1">
                <span className="text-[10px] text-muted font-semibold uppercase leading-none whitespace-nowrap">
                  Sisa Hutang Kita
                </span>
                <span
                  className={`text-[9px] font-semibold text-terra bg-terra/15 px-2 py-0.5 rounded-full leading-none shrink-0 transition-opacity ${
                    filter === "hutang" ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  Aktif ✕
                </span>
              </div>
              <span className="text-[14px] font-semibold text-terra mt-1 block">
                <Money value={totals.hutang} />
              </span>
            </Card>
          </button>

          <button
            type="button"
            onClick={() => setFilter((cur) => (cur === "piutang" ? "all" : "piutang"))}
            className="text-left w-full focus:outline-none"
          >
            <Card
              className={`p-4 border ring-2 transition-colors ${
                filter === "piutang"
                  ? "border-sage ring-sage/30 bg-sage/5"
                  : "border-line ring-transparent bg-surface"
              }`}
            >
              <div className="flex items-center justify-between h-5 gap-1">
                <span className="text-[10px] text-muted font-semibold uppercase leading-none whitespace-nowrap">
                  Sisa Piutang
                </span>
                <span
                  className={`text-[9px] font-semibold text-sage bg-sage/15 px-2 py-0.5 rounded-full leading-none shrink-0 transition-opacity ${
                    filter === "piutang" ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  Aktif ✕
                </span>
              </div>
              <span className="text-[14px] font-semibold text-sage mt-1 block">
                <Money value={totals.piutang} />
              </span>
            </Card>
          </button>
        </div>
        <p className="text-[12px] text-muted leading-relaxed px-1">
          Saat menambah, pilih dompet supaya uang pinjaman yang diterima (atau dipinjamkan) langsung tercatat. Tombol Bayar dan Terima juga ikut menggerakkan saldo dompet.
        </p>

        {list.length > 0 && (
          <Card className="bg-surface border border-line p-0 overflow-hidden">
            <button onClick={() => setShowParty((v) => !v)} className="w-full flex items-center gap-2 p-4 text-[12px] font-semibold text-muted uppercase">
              <Users size={15} /> Ringkasan per pihak <ChevronDown size={16} className={`ml-auto transition-transform ${showParty ? "rotate-180" : ""}`} />
            </button>
            {showParty && (
              <div className="divide-y divide-line border-t border-line">
                {byParty.map(([name, v]) => (
                  <div key={name} className="flex justify-between px-4 py-2 text-[13px]">
                    <span className="text-ink">{name}</span>
                    <span className="text-right">
                      {v.hutang > 0 && <span className="text-terra block"><Money sign="−" value={v.hutang} /></span>}
                      {v.piutang > 0 && <span className="text-sage block"><Money sign="+" value={v.piutang} /></span>}
                      {v.hutang === 0 && v.piutang === 0 && <span className="text-muted">Lunas</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {isLoading ? (
          <p className="text-[13px] text-muted text-center py-6">Memuat…</p>
        ) : list.length === 0 ? (
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">
            Belum ada catatan hutang atau piutang.
          </Card>
        ) : (
          <>
            {(filter === "all" || filter === "hutang") && (
              hutang.length > 0 ? (
                <div className="space-y-2">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted px-1">
                    Hutang (kita berutang)
                  </h2>
                  {hutang.map((d) => (
                    <Item key={d.id} d={d} />
                  ))}
                </div>
              ) : filter === "hutang" ? (
                <Card className="p-4 text-center text-[13px] text-muted bg-surface border border-line">
                  Tidak ada catatan hutang.
                </Card>
              ) : null
            )}

            {(filter === "all" || filter === "piutang") && (
              piutang.length > 0 ? (
                <div className="space-y-2">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted px-1">
                    Piutang (orang berutang ke kita)
                  </h2>
                  {piutang.map((d) => (
                    <Item key={d.id} d={d} />
                  ))}
                </div>
              ) : filter === "piutang" ? (
                <Card className="p-4 text-center text-[13px] text-muted bg-surface border border-line">
                  Tidak ada catatan piutang.
                </Card>
              ) : null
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
      // Cicilan yang terbayar penuh memajukan jatuh tempo ke bulan berikutnya.
      due_date: debt.due_date && Number(debt.installment) > 0
        ? addMonths(debt.due_date, Math.floor(a / Number(debt.installment)))
        : debt.due_date,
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
