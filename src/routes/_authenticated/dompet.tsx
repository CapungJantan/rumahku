import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { deleteWallet } from "@/lib/wallet-actions";
import { fmtAmountInput, parseAmount, rp, toISODate } from "@/lib/format";
import {
  CARD_KIND, cardDebtTotal, cardStatus, cashTotal, isCard, WALLET_GROUPS, walletGroup, walletHint,
  type CardFields, type WalletGroup, type WalletWithBalance,
} from "@/lib/wallet";
import { WalletCarousel } from "@/components/app/wallet-carousel";
import { Balance, BalanceToggle } from "@/components/app/balance-visibility";
import { Btn, Card, Field, Screen, Select, Sheet, TextInput } from "@/components/app/ui";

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

export const Route = createFileRoute("/_authenticated/dompet")({
  head: () => ({
    meta: [
      { title: "Dompet · Ruma" },
      { name: "description", content: "Kelola dompet dan rekening keluarga." },
    ],
  }),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(financeQuery()); },
  component: DompetPage,
});

function DompetPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(financeQuery());

  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wName, setWName] = useState("");
  const [wKind, setWKind] = useState<WalletGroup>("bank");
  const [wLimit, setWLimit] = useState("");
  const [wDebt, setWDebt] = useState("");
  const [wStatement, setWStatement] = useState("");
  const [wDue, setWDue] = useState("");
  const [wLast4, setWLast4] = useState("");
  const [wColor, setWColor] = useState("terra");
  const [wOwner, setWOwner] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [walletToDelete, setWalletToDelete] = useState<WalletWithBalance | null>(null);
  const [deleting, setDeleting] = useState(false);

  function refresh() {
    return Promise.all([
      qc.invalidateQueries({ queryKey: ["keuangan"] }),
      qc.invalidateQueries({ queryKey: ["beranda"] }),
    ]);
  }

  const header = (canAdd: boolean) => (
    <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
      <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
      <div className="flex-1 min-w-0">
        <h1 className="text-[18px] font-semibold text-ink leading-tight">Dompet & Rekening</h1>
        <p className="text-[12px] text-muted truncate">Saldo tiap dompet dan rekening keluarga</p>
      </div>
      {canAdd && <Btn className="!h-10 !px-4 text-[13px] shrink-0" onClick={() => setShowAdd(true)}><Plus size={15} className="mr-1 inline" />Tambah</Btn>}
    </div>
  );

  if (!data) {
    return (
      <div className="mx-auto">
        <Screen className="space-y-4">
          {header(false)}
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">Buat atau gabung keluarga dulu di Beranda.</Card>
        </Screen>
      </div>
    );
  }

  const { wallets, walletBalances, me, members } = data;
  const total = cashTotal(walletBalances);
  const cardDebt = cardDebtTotal(walletBalances);
  const selected: WalletWithBalance | undefined = walletBalances.find((w) => w.id === selectedId);
  const isCardForm = wKind === "card";

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!wName.trim()) return;
    if (isCardForm && parseAmount(wLimit) <= 0) return void toast.error("Isi limit kartu.");
    setBusy(true);
    try {
      // Tagihan awal disimpan sebagai saldo minus.
      const card: CardFields & { initial_balance?: number } = isCardForm
        ? { credit_limit: parseAmount(wLimit), statement_day: Number(wStatement) || null, due_day: Number(wDue) || null, initial_balance: -(parseAmount(wDebt) || 0) }
        : {};
      const { error } = await supabase.from("wallets").insert({
        ...(card as { initial_balance?: number }), // kolom kartu belum ada di tipe database
        family_id: me.family_id,
        name: wName.trim(),
        kind: isCardForm ? CARD_KIND : wKind,
        color: wColor,
        owner_member_id: wOwner || null,
        label: wOwner ? `Dompet ${members.find((m) => m.id === wOwner)?.name ?? "anak"}` : "Rekening keluarga",
        last4: wLast4.trim() || "",
        sort: wallets.length,
      });
      if (error) throw error;
      toast.success("Dompet baru berhasil ditambahkan!");
      setWName(""); setWLast4(""); setWOwner(""); setWLimit(""); setWDebt(""); setWStatement(""); setWDue("");
      setShowAdd(false);
      void refresh();
    } catch (err) {
      toast.error(walletError(err, "Gagal menambahkan dompet."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!walletToDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteWallet(walletToDelete.id, me.family_id);
      await refresh();
      setWalletToDelete(null);
      setSelectedId(null);
      toast.success("Dompet berhasil dihapus.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus dompet. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto">
      <Screen className="space-y-4">
        {header(true)}

        <div className="grid grid-cols-2 gap-2.5">
          <Card className="p-3.5 bg-surface border border-line">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] text-muted font-semibold uppercase">Total Saldo</span>
              <span className="-my-2.5 -mr-2"><BalanceToggle /></span>
            </div>
            <span className="text-[14px] font-semibold text-ink mt-1 block"><Balance value={total} /></span>
          </Card>
          <Card className="p-3.5 bg-surface border border-line">
            <span className="text-[10px] text-muted font-semibold uppercase block">Tagihan Kartu</span>
            <span className="text-[14px] font-semibold text-terra mt-1 block"><Balance value={cardDebt} /></span>
          </Card>
        </div>

        {WALLET_GROUPS.map((group) => {
          const list = walletBalances.filter((w) => walletGroup(w.kind) === group.id);
          return (
            <section key={group.id} aria-label={group.title}>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-[15px] font-semibold text-ink">{group.title}</h2>
                <span className="text-[12px] text-muted">{list.length}</span>
              </div>
              <WalletCarousel
                wallets={list}
                label={`Dompet ${group.title}`}
                onSelect={(w) => setSelectedId(w.id)}
                onAdd={() => { setWKind(group.id); setShowAdd(true); }}
                addLabel={`Tambah ${group.title}`}
              />
            </section>
          );
        })}
      </Screen>

      {selected && !walletToDelete && (
        <WalletSheet
          key={selected.id}
          wallet={selected}
          sources={walletBalances.filter((w) => !isCard(w))}
          familyId={me.family_id}
          memberId={me.id}
          canDelete={me.role === "parent"}
          onDelete={() => setWalletToDelete(selected)}
          onClose={() => setSelectedId(null)}
          onSaved={refresh}
        />
      )}

      {showAdd && (
        <Sheet open onClose={() => setShowAdd(false)} title="Tambah Dompet">
          <form onSubmit={handleAdd} className="space-y-3">
            <Field label="Nama Dompet / Bank">
              <TextInput placeholder="Contoh: BCA Utama, Gopay, Kas Tunai" value={wName} onChange={(e) => setWName(e.target.value)} required />
            </Field>
            <div className={isCardForm ? "grid gap-2" : "grid grid-cols-2 gap-2"}>
              <Field label="Tipe Dompet">
                <Select value={wKind} onChange={(e) => setWKind(e.target.value as WalletGroup)}>
                  {WALLET_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                </Select>
              </Field>
              <Field label="4 Digit Terakhir">
                <TextInput placeholder="Opsional" value={wLast4} inputMode="numeric" onChange={(e) => setWLast4(e.target.value.replace(/\D/g, ""))} maxLength={4} />
              </Field>
            </div>
            {isCardForm && (
              <>
                <Field label="Limit kartu (Rp)">
                  <TextInput inputMode="numeric" placeholder="0" value={wLimit} onChange={(e) => setWLimit(fmtAmountInput(e.target.value))} required />
                </Field>
                <Field label="Tagihan saat ini (Rp)">
                  <TextInput inputMode="numeric" placeholder="Opsional" value={wDebt} onChange={(e) => setWDebt(fmtAmountInput(e.target.value))} />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Tgl cetak"><DaySelect value={wStatement} onChange={setWStatement} /></Field>
                  <Field label="Jatuh tempo"><DaySelect value={wDue} onChange={setWDue} /></Field>
                </div>
              </>
            )}
            <Field label="Pemilik Dompet">
              <Select value={wOwner} onChange={(e) => setWOwner(e.target.value)}>
                <option value="">Rekening Keluarga (Bersama)</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.role === "parent" ? "Orang Tua" : "Anak"})</option>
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
                    className={`h-8 rounded-xl ${pal.bg} border-2 transition-transform active:scale-95 ${wColor === pal.id ? "border-ink scale-105" : "border-transparent"}`}
                    title={pal.label}
                  />
                ))}
              </div>
            </Field>
            <Btn type="submit" disabled={busy} className="w-full">{busy ? "Menyimpan…" : "Simpan"}</Btn>
          </form>
        </Sheet>
      )}

      {walletToDelete && (
        <Sheet open onClose={() => { if (!deleting) setWalletToDelete(null); }} title="Hapus Dompet">
          <div className="p-4 rounded-2xl border border-destructive/30 bg-destructive/5 space-y-3">
            <p className="text-[13px] font-semibold text-ink">Hapus dompet &ldquo;{walletToDelete.name}&rdquo;?</p>
            <p className="text-[12px] text-muted leading-relaxed">
              Tindakan ini tidak bisa dibatalkan. Riwayat transaksi lama tetap tersimpan, namun dompet tidak akan muncul lagi di pencatatan baru.
            </p>
            <div className="flex gap-2 pt-2">
              <Btn type="button" variant="ghost" className="flex-1" disabled={deleting} onClick={() => setWalletToDelete(null)}>Batal</Btn>
              <Btn type="button" className="flex-1" disabled={deleting} onClick={handleDelete}>{deleting ? "Menghapus…" : "Ya, Hapus"}</Btn>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function walletError(err: unknown, fallback: string) {
  const message = err && typeof err === "object" && "message" in err ? String(err.message) : "";
  if (/credit_limit|statement_day|due_day/.test(message)) return "Kolom kartu kredit belum ada di database. Jalankan migrasi di Lovable dulu.";
  return message || fallback;
}

function DaySelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">-</option>
      {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>Tgl {i + 1}</option>)}
    </Select>
  );
}

function WalletSheet({ wallet, sources, familyId, memberId, canDelete, onDelete, onClose, onSaved }: {
  wallet: WalletWithBalance; sources: WalletWithBalance[]; familyId: string; memberId: string;
  canDelete: boolean; onDelete: () => void; onClose: () => void; onSaved: () => Promise<unknown>;
}) {
  const card = isCard(wallet) ? cardStatus(wallet) : null;
  const [from, setFrom] = useState(sources[0]?.id ?? "");
  const [amount, setAmount] = useState(card?.debt ? fmtAmountInput(String(card.debt)) : "");
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [limit, setLimit] = useState(card?.limit ? fmtAmountInput(String(card.limit)) : "");
  const [statement, setStatement] = useState(String(wallet.statement_day ?? ""));
  const [due, setDue] = useState(String(wallet.due_day ?? ""));
  const [busy, setBusy] = useState(false);

  async function run(action: () => PromiseLike<{ error: unknown }>, success: string) {
    setBusy(true);
    const { error } = await action();
    setBusy(false);
    if (error) return void toast.error(walletError(error, "Gagal menyimpan."));
    toast.success(success);
    void onSaved();
    onClose();
  }

  function pay(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!card || !from || value <= 0) return void toast.error("Isi nominal dan dompet pembayar.");
    if (value > card.debt) return void toast.error("Nominal melebihi tagihan.");
    void run(
      () => supabase.from("transactions").insert({
        family_id: familyId, member_id: memberId, wallet_id: from, to_wallet_id: wallet.id,
        type: "transfer", amount: value, fee: 0, date, note: `Bayar tagihan ${wallet.name}`,
      }),
      "Pembayaran tagihan dicatat!",
    );
  }

  const update = (fields: CardFields & { color?: string }, success: string) =>
    run(() => supabase.from("wallets").update(fields as never).eq("id", wallet.id), success);

  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={wallet.name}>
      <div className="space-y-4">
        <p className="text-[13px] text-muted">
          {card ? `Tagihan ${rp(card.debt)} · ${card.limit ? walletHint(wallet) : "limit belum diisi"}` : `Saldo ${rp(wallet.balance)}`}
        </p>

        {card && card.debt > 0 && (
          <form onSubmit={pay} className="space-y-2.5">
            <Field label="Bayar dari">
              <Select value={from} onChange={(e) => setFrom(e.target.value)}>
                {sources.map((w) => <option key={w.id} value={w.id}>{w.name} ({rp(w.balance)})</option>)}
              </Select>
            </Field>
            <Field label="Nominal (Rp)"><TextInput inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtAmountInput(e.target.value))} /></Field>
            <Field label="Tanggal"><TextInput type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Btn type="submit" disabled={busy} className="w-full">Bayar tagihan</Btn>
          </form>
        )}

        {card && (
          <div className="space-y-2.5 border-t border-line pt-3">
            <Field label="Limit kartu (Rp)"><TextInput inputMode="numeric" value={limit} onChange={(e) => setLimit(fmtAmountInput(e.target.value))} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Tgl cetak"><DaySelect value={statement} onChange={setStatement} /></Field>
              <Field label="Jatuh tempo"><DaySelect value={due} onChange={setDue} /></Field>
            </div>
            <Btn type="button" variant="soft" disabled={busy} className="w-full" onClick={() => {
              if (parseAmount(limit) <= 0) return void toast.error("Isi limit kartu.");
              void update({ credit_limit: parseAmount(limit), statement_day: Number(statement) || null, due_day: Number(due) || null }, "Data kartu disimpan.");
            }}>Simpan data kartu</Btn>
          </div>
        )}

        <div className="space-y-1.5 border-t border-line pt-3">
          <span className="text-[11px] text-muted block">Warna</span>
          <div className="grid grid-cols-7 gap-1.5">
            {WALLET_PALETTE.map((pal) => (
              <button key={pal.id} type="button" disabled={busy} title={pal.label} aria-label={pal.label}
                onClick={() => void update({ color: pal.id }, "Warna dompet berhasil diubah!")}
                className={`h-8 rounded-lg ${pal.bg} border-2 ${wallet.color === pal.id ? "border-ink" : "border-transparent"}`} />
            ))}
          </div>
        </div>

        {canDelete && <Btn type="button" variant="ghost" className="w-full" disabled={busy} onClick={onDelete}>Hapus dompet</Btn>}
      </div>
    </Sheet>
  );
}
