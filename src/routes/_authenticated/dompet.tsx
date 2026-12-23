import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { deleteWallet } from "@/lib/wallet-actions";
import type { Wallet } from "@/lib/data";
import { rp } from "@/lib/format";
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
      { title: "Dompet · Rumahku" },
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
  const [wKind, setWKind] = useState<"bank" | "ewallet" | "cash">("bank");
  const [wLast4, setWLast4] = useState("");
  const [wColor, setWColor] = useState("terra");
  const [wOwner, setWOwner] = useState("");

  const [editingColorId, setEditingColorId] = useState<string | null>(null);
  const [walletToDelete, setWalletToDelete] = useState<Wallet | null>(null);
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
      <div className="mx-auto max-w-[440px]">
        <Screen className="space-y-4">
          {header(false)}
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">Buat atau gabung keluarga dulu di Beranda.</Card>
        </Screen>
      </div>
    );
  }

  const { wallets, walletBalances, me, members } = data;
  const total = walletBalances.reduce((s, w) => s + w.balance, 0);

  async function handleAdd(e: React.FormEvent) {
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
      toast.success("Dompet baru berhasil ditambahkan!");
      setWName(""); setWLast4(""); setWOwner("");
      setShowAdd(false);
      void refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambahkan dompet.");
    } finally {
      setBusy(false);
    }
  }

  async function handleColor(walletId: string, color: string) {
    try {
      const { error } = await supabase.from("wallets").update({ color }).eq("id", walletId);
      if (error) throw error;
      toast.success("Warna dompet berhasil diubah!");
      setEditingColorId(null);
      void refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah warna dompet.");
    }
  }

  async function handleDelete() {
    if (!walletToDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteWallet(walletToDelete.id, me.family_id);
      await refresh();
      setWalletToDelete(null);
      toast.success("Dompet berhasil dihapus.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus dompet. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[440px]">
      <Screen className="space-y-4">
        {header(true)}

        <div className="grid grid-cols-2 gap-2.5">
          <Card className="p-3.5 bg-surface border border-line">
            <span className="text-[10px] text-muted font-semibold uppercase block">Total Saldo</span>
            <span className="text-[17px] font-semibold text-ink mt-1 block">{rp(total)}</span>
          </Card>
          <Card className="p-3.5 bg-surface border border-line">
            <span className="text-[10px] text-muted font-semibold uppercase block">Jumlah Dompet</span>
            <span className="text-[17px] font-semibold text-ink mt-1 block">{wallets.length}</span>
          </Card>
        </div>

        {wallets.length === 0 ? (
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">Belum ada dompet. Tekan Tambah untuk membuat yang pertama.</Card>
        ) : (
          <div className="space-y-2.5">
            {wallets.map((w) => {
              const bal = walletBalances.find((b) => b.id === w.id)?.balance ?? 0;
              return (
                <Card key={w.id} className="p-4 bg-surface border border-line space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: WALLET_PALETTE.find((p) => p.id === w.color)?.hex ?? w.color }} />
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-ink truncate">{w.name}</div>
                        <div className="text-[11px] text-muted truncate">{w.label || "Rekening bersama"}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[13px] font-semibold text-ink">{rp(bal)}</div>
                      <div className="flex items-center gap-2 justify-end">
                        <button type="button" onClick={() => setEditingColorId(editingColorId === w.id ? null : w.id)} className="text-[11px] text-terra">Ubah Warna</button>
                        {me.role === "parent" && (
                          <button type="button" onClick={() => setWalletToDelete(w)} className="text-[11px] text-muted">Hapus</button>
                        )}
                      </div>
                    </div>
                  </div>

                  {editingColorId === w.id && (
                    <div className="pt-2 border-t border-line/60 space-y-1.5">
                      <span className="text-[11px] text-muted block">Pilih warna baru:</span>
                      <div className="grid grid-cols-7 gap-1.5">
                        {WALLET_PALETTE.map((pal) => (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() => handleColor(w.id, pal.id)}
                            className={`h-7 rounded-lg ${pal.bg} border transition-transform active:scale-95 ${w.color === pal.id ? "border-ink scale-105" : "border-transparent"}`}
                            title={pal.label}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </Screen>

      {showAdd && (
        <Sheet open onClose={() => setShowAdd(false)} title="Tambah Dompet">
          <form onSubmit={handleAdd} className="space-y-3">
            <Field label="Nama Dompet / Bank">
              <TextInput placeholder="Contoh: BCA Utama, Gopay, Kas Tunai" value={wName} onChange={(e) => setWName(e.target.value)} required />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Tipe Dompet">
                <Select value={wKind} onChange={(e) => setWKind(e.target.value as "bank" | "ewallet" | "cash")}>
                  <option value="bank">Bank</option>
                  <option value="ewallet">E-Wallet</option>
                  <option value="cash">Tunai / Kas</option>
                </Select>
              </Field>
              <Field label="4 Digit Terakhir">
                <TextInput placeholder="Opsional" value={wLast4} onChange={(e) => setWLast4(e.target.value)} maxLength={4} />
              </Field>
            </div>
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
