import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, Check, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import { WISHLIST_KEY, canManageWishlistItem, isBought, wishlistQuery, wishlistTotals, type WishlistItem } from "@/lib/wishlist";
import { fmtAmountInput, parseAmount, rp, shortDate, toISODate } from "@/lib/format";
import { Btn, Card, Chip, Field, Screen, Sheet, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/wishlist")({
  head: () => ({
    meta: [
      { title: "Wishlist Barang · Rumahku" },
      { name: "description", content: "Daftar barang impian keluarga, lengkap dengan harga dan status beli." },
      { property: "og:title", content: "Wishlist Barang · Rumahku" },
      { property: "og:description", content: "Daftar barang impian keluarga, lengkap dengan harga dan status beli." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WishlistPage,
});

type Editing = { item: WishlistItem | null };

function WishlistPage() {
  const qc = useQueryClient();
  const { data: list = [], isLoading, isError, refetch } = useQuery(wishlistQuery());
  const { data: home } = useQuery(homeQuery("goals"));
  const [tab, setTab] = useState<"wanted" | "bought">("wanted");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const me = home?.me;
  const totals = useMemo(() => wishlistTotals(list), [list]);
  const shown = list.filter((i) => isBought(i) === (tab === "bought"));
  const nameOf = (id: string | null) => home?.members.find((m) => m.id === id)?.name ?? null;
  const refresh = () => void qc.invalidateQueries({ queryKey: WISHLIST_KEY });

  async function setBought(item: WishlistItem, bought: boolean) {
    setBusyId(item.id);
    const { data, error } = await supabase
      .from("wishlist_items")
      .update({ status: bought ? "bought" : "wanted", bought_at: bought ? toISODate(new Date()) : null })
      .eq("id", item.id)
      .select("id");
    setBusyId(null);
    if (error || !data?.length) { toast.error("Status barang belum bisa diubah."); return; }
    toast.success(bought ? "Ditandai sudah dibeli." : "Dikembalikan ke daftar ingin dibeli.");
    refresh();
  }

  async function remove(item: WishlistItem) {
    if (!confirm(`Hapus "${item.name}" dari wishlist?`)) return;
    setBusyId(item.id);
    const { data, error } = await supabase.from("wishlist_items").delete().eq("id", item.id).select("id");
    setBusyId(null);
    if (error || !data?.length) { toast.error("Barang belum bisa dihapus."); return; }
    toast.success("Barang dihapus.");
    refresh();
  }

  return (
    <div className="mx-auto max-w-[440px]">
      <Screen className="space-y-4">
        <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
          <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold text-ink leading-tight">Wishlist Barang</h1>
            <p className="text-[12px] text-muted truncate">Barang impian keluarga & status belinya</p>
          </div>
          {me && <Btn className="!h-10 !px-4 text-[13px] shrink-0" onClick={() => setEditing({ item: null })}><Plus size={15} className="mr-1 inline" />Tambah</Btn>}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Card className="p-3.5 bg-surface border border-line">
            <span className="text-[10px] text-muted font-semibold uppercase block">Ingin dibeli · {totals.wantedCount}</span>
            <span className="text-[17px] font-semibold text-terra mt-1 block">{rp(totals.wantedTotal)}</span>
          </Card>
          <Card className="p-3.5 bg-surface border border-line">
            <span className="text-[10px] text-muted font-semibold uppercase block">Sudah dibeli · {totals.boughtCount}</span>
            <span className="text-[17px] font-semibold text-sage mt-1 block">{rp(totals.boughtTotal)}</span>
          </Card>
        </div>

        <div className="flex gap-2">
          <Chip active={tab === "wanted"} onClick={() => setTab("wanted")}>Ingin dibeli</Chip>
          <Chip active={tab === "bought"} onClick={() => setTab("bought")}>Sudah dibeli</Chip>
        </div>

        {isLoading ? (
          <p className="text-[13px] text-muted text-center py-6">Memuat…</p>
        ) : isError ? (
          <Card className="p-6 text-center bg-surface border border-line space-y-3">
            <p className="text-[13px] text-muted">Wishlist belum bisa dimuat.</p>
            <Btn variant="secondary" onClick={() => void refetch()}>Coba lagi</Btn>
          </Card>
        ) : shown.length === 0 ? (
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">
            {tab === "wanted" ? "Belum ada barang impian. Sentuh Tambah untuk mulai." : "Belum ada barang yang ditandai sudah dibeli."}
          </Card>
        ) : (
          <ul className="space-y-2">
            {shown.map((item) => {
              const bought = isBought(item);
              const manage = me ? canManageWishlistItem(item, me) : false;
              const by = nameOf(item.member_id);
              return (
                <li key={item.id}>
                  <Card className="p-4 bg-surface border border-line space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-[14px] font-semibold text-ink min-w-0 break-words ${bought ? "line-through decoration-ink/30" : ""}`}>{item.name}</span>
                      <span className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${bought ? "bg-sage/15 text-sage" : "bg-terra/10 text-terra"}`}>{bought ? "Sudah dibeli" : "Ingin dibeli"}</span>
                    </div>
                    <div className="text-[16px] font-semibold text-ink">{Number(item.price) > 0 ? rp(Number(item.price)) : "Harga belum diisi"}</div>
                    <div className="text-[12px] text-muted space-y-0.5">
                      {by && <div>Ditambahkan {by}</div>}
                      {bought && item.bought_at && <div>Dibeli {shortDate(new Date(item.bought_at))}</div>}
                      {item.note && <div className="break-words">Ket: {item.note}</div>}
                    </div>
                    {manage && (
                      <div className="flex items-center gap-2 pt-1">
                        <Btn variant="secondary" disabled={busyId === item.id} className="!h-9 !px-4 text-[13px]" onClick={() => void setBought(item, !bought)}>
                          {bought ? <><Undo2 size={15} className="mr-1.5 inline" />Batalkan</> : <><Check size={15} className="mr-1.5 inline" />Tandai dibeli</>}
                        </Btn>
                        <button type="button" onClick={() => setEditing({ item })} aria-label={`Ubah ${item.name}`} className="ml-auto w-9 h-9 rounded-full bg-sand/60 text-muted flex items-center justify-center"><Pencil size={15} /></button>
                        <button type="button" disabled={busyId === item.id} onClick={() => void remove(item)} aria-label={`Hapus ${item.name}`} className="w-9 h-9 rounded-full bg-sand/60 text-muted flex items-center justify-center"><Trash2 size={15} /></button>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </Screen>

      {editing && me && (
        <ItemSheet item={editing.item} familyId={me.family_id} memberId={me.id} onClose={() => setEditing(null)} onDone={refresh} />
      )}
    </div>
  );
}

function ItemSheet({ item, familyId, memberId, onClose, onDone }: { item: WishlistItem | null; familyId: string; memberId: string; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item && Number(item.price) > 0 ? fmtAmountInput(String(Number(item.price))) : "");
  const [note, setNote] = useState(item?.note ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast.error("Isi nama barang dulu."); return; }
    const values = { name: name.trim(), price: Math.max(0, parseAmount(price)), note: note.trim() };
    setBusy(true);
    const res = item
      ? await supabase.from("wishlist_items").update(values).eq("id", item.id).select("id")
      : await supabase.from("wishlist_items").insert({ ...values, family_id: familyId, member_id: memberId }).select("id");
    setBusy(false);
    if (res.error || !res.data?.length) { toast.error("Barang belum bisa disimpan."); return; }
    toast.success(item ? "Barang diperbarui." : "Barang ditambahkan ke wishlist!");
    onDone(); onClose();
  }

  return (
    <Sheet open onClose={onClose} title={item ? "Ubah Barang" : "Tambah Barang"}>
      <form onSubmit={submit} className="space-y-3.5">
        <Field label="Nama barang"><TextInput placeholder="mis. Kulkas dua pintu" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Harga (Rp)"><TextInput inputMode="numeric" placeholder="0" value={price} onChange={(e) => setPrice(fmtAmountInput(e.target.value))} /></Field>
        <Field label="Catatan (opsional)"><TextInput placeholder="mis. toko, warna, ukuran" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></Field>
        <Btn type="submit" disabled={busy} className="w-full">{busy ? "Menyimpan…" : "Simpan"}</Btn>
      </form>
    </Sheet>
  );
}
