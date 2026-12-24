import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, Check, Clock, Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import { WISHLIST_KEY, isBought, wishlistQuery, wishlistTotals, type WishlistItem } from "@/lib/wishlist";
import { fmtAmountInput, parseAmount, rp, shortDate, toISODate } from "@/lib/format";
import { Btn, Card, Chip, CustomSelect, Field, Screen, Sheet, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/wishlist")({
  head: () => ({
    meta: [
      { title: "Wishlist Barang · Rumahku" },
      { name: "description", content: "Daftar barang impian keluarga & pencatatan pengeluarannya saat dibeli." },
      { property: "og:title", content: "Wishlist Barang · Rumahku" },
      { property: "og:description", content: "Daftar barang impian keluarga & pencatatan pengeluarannya saat dibeli." },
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
  const { data: home } = useQuery(homeQuery("dashboard"));
  const [tab, setTab] = useState<"wanted" | "bought" | "requests">("wanted");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [buyingItem, setBuyingItem] = useState<WishlistItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const me = home?.me;
  const familyId = home?.family?.id;
  const wallets = home?.wallets ?? [];
  const members = home?.members ?? [];
  const isParent = Boolean(me?.role === "parent" || me?.is_head);

  // Ambil kategori pengeluaran keluarga
  const { data: categories = [] } = useQuery({
    queryKey: ["categories", familyId],
    queryFn: async () => {
      if (!familyId) return [];
      const { data } = await supabase
        .from("categories")
        .select("id, name, kind")
        .eq("family_id", familyId)
        .eq("kind", "expense")
        .order("name");
      return data ?? [];
    },
    enabled: !!familyId,
  });

  // Ambil daftar permintaan keluarga yang menunggu persetujuan (khusus orang tua)
  const { data: requests = [] } = useQuery({
    queryKey: ["requests", familyId],
    queryFn: async () => {
      if (!familyId) return [];
      const { data, error } = await supabase
        .from("requests")
        .select("*")
        .eq("family_id", familyId)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!familyId && isParent,
  });

  const totals = useMemo(() => wishlistTotals(list), [list]);
  
  // Akun Anak: hanya menampilkan barang miliknya sendiri
  // Akun Orang Tua: menampilkan sesuai tab yang dipilih
  const shown = useMemo(() => {
    if (!isParent) {
      return list.filter((i) => i.member_id === me?.id);
    }
    return list.filter((i) => isBought(i) === (tab === "bought"));
  }, [isParent, list, me?.id, tab]);

  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? null;
  const catName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? null;
  const walletName = (txId: string | null) => {
    if (!txId) return null;
    const tx = home?.transactions?.find((t) => t.id === txId);
    return wallets.find((w) => w.id === tx?.wallet_id)?.name ?? null;
  };

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: WISHLIST_KEY });
    void qc.invalidateQueries({ queryKey: ["requests", familyId] });
    void qc.invalidateQueries({ queryKey: ["beranda"] });
  };

  // Orang tua menyetujui permintaan usulan keluarga
  async function handleApproveRequest(req: any) {
    if (!familyId) return;
    setBusyId(req.id);
    try {
      // 1. Perbarui status permintaan di tabel requests
      const { error: reqErr } = await supabase
        .from("requests")
        .update({ status: "approved", decided_by: me?.name || "Orang Tua" })
        .eq("id", req.id);
      if (reqErr) throw reqErr;

      // 2. Otomatis masukkan barang ke wishlist_items
      const { error: wlErr } = await supabase.from("wishlist_items").insert({
        family_id: familyId,
        member_id: req.member_id,
        name: req.title,
        price: req.amount || 0,
        status: "wanted",
      });
      if (wlErr) throw wlErr;

      toast.success(`Permintaan "${req.title}" disetujui & masuk ke Wishlist!`);
      refresh();
      setTab("wanted");
    } catch (err: any) {
      toast.error(err.message || "Gagal menyetujui permintaan.");
    } finally {
      setBusyId(null);
    }
  }

  // Orang tua menolak permintaan usulan
  async function handleRejectRequest(req: any) {
    setBusyId(req.id);
    try {
      const { error } = await supabase
        .from("requests")
        .update({ status: "rejected", decided_by: me?.name || "Orang Tua" })
        .eq("id", req.id);
      if (error) throw error;

      toast.success(`Permintaan "${req.title}" ditolak.`);
      refresh();
    } catch (err: any) {
      toast.error(err.message || "Gagal memproses permintaan.");
    } finally {
      setBusyId(null);
    }
  }

  // Batalkan status beli (Undo) & hapus transaksi pengeluarannya
  async function handleUndoBought(item: WishlistItem) {
    if (!confirm(`Batalkan status beli untuk "${item.name}"? Transaksi pengeluaran di dompet akan ikut dihapus.`)) return;
    setBusyId(item.id);

    if (item.transaction_id) {
      await supabase.from("transactions").delete().eq("id", item.transaction_id);
    }

    const { error } = await supabase
      .from("wishlist_items")
      .update({ status: "wanted", bought_at: null, price: 0, transaction_id: null })
      .eq("id", item.id);

    setBusyId(null);
    if (error) { toast.error("Gagal membatalkan status pembelian."); return; }
    toast.success("Barang dikembalikan ke 'Ingin dibeli' & saldo dipulihkan.");
    refresh();
  }

  // Hapus barang dari wishlist
  async function remove(item: WishlistItem) {
    if (!confirm(`Hapus "${item.name}" dari wishlist?`)) return;
    setBusyId(item.id);

    if (item.transaction_id) {
      await supabase.from("transactions").delete().eq("id", item.transaction_id);
    }

    const { error } = await supabase.from("wishlist_items").delete().eq("id", item.id);
    setBusyId(null);
    if (error) { toast.error("Barang belum bisa dihapus."); return; }
    toast.success("Barang dihapus dari wishlist.");
    refresh();
  }

  return (
    <div className="mx-auto max-w-[440px]">
      <Screen className="space-y-4">
        {/* Header Bersih */}
        <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
          <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink">
            <ArrowLeft size={18} />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold text-ink leading-tight">Wishlist Barang</h1>
            <p className="text-[12px] text-muted truncate">
              {isParent ? "Daftar impian & persetujuan usulan keluarga" : "Daftar barang impian saya"}
            </p>
          </div>
          {/* Tombol Tambah HANYA muncul untuk Orang Tua */}
          {isParent && (
            <Btn className="!h-10 !px-4 text-[13px] shrink-0" onClick={() => setEditing({ item: null })}>
              <Plus size={15} className="mr-1 inline" />Tambah
            </Btn>
          )}
        </div>

        {/* ================= KHUSUS AKUN ORANG TUA ================= */}
        {isParent && (
          <>
            {/* Ringkasan Minimalis */}
            <div className="grid grid-cols-2 gap-2.5">
              <Card className="p-3.5 bg-surface border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase block">Ingin dibeli</span>
                <span className="text-[17px] font-semibold text-terra mt-1 block">{totals.wantedCount} Barang</span>
              </Card>
              <Card className="p-3.5 bg-surface border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase block">Sudah dibeli ({totals.boughtCount})</span>
                <span className="text-[17px] font-semibold text-sage mt-1 block">{rp(totals.boughtTotal)}</span>
              </Card>
            </div>

            {/* Spanduk Notifikasi Permintaan Baru */}
            {tab !== "requests" && requests.length > 0 && (
              <button
                type="button"
                onClick={() => setTab("requests")}
                className="w-full text-left bg-[#8FC2EE]/20 border border-[#8FC2EE]/50 rounded-2xl p-3 flex items-center justify-between text-[12px] text-ink active:opacity-80 transition-opacity"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#1A4F7C] shrink-0 animate-pulse" />
                  <span className="truncate">
                    Ada <b>{requests.length}</b> permintaan usulan barang dari keluarga
                  </span>
                </div>
                <span className="font-semibold text-terra shrink-0 ml-2">Tinjau &rarr;</span>
              </button>
            )}

            {/* Tab Pilihan Orang Tua */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <Chip active={tab === "wanted"} onClick={() => setTab("wanted")}>
                Ingin dibeli ({totals.wantedCount})
              </Chip>
              <Chip active={tab === "bought"} onClick={() => setTab("bought")}>
                Sudah dibeli ({totals.boughtCount})
              </Chip>
              <Chip active={tab === "requests"} onClick={() => setTab("requests")}>
                Permintaan
                {requests.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#8FC2EE] text-[#1A4F7C]">
                    {requests.length}
                  </span>
                )}
              </Chip>
            </div>
          </>
        )}

        {/* ================= TAB PERMINTAAN (KHUSUS ORANG TUA) ================= */}
        {isParent && tab === "requests" ? (
          <div className="space-y-2.5">
            {requests.length === 0 ? (
              <Card className="p-8 text-center text-[13px] text-muted bg-surface border border-line">
                Tidak ada permintaan usulan barang yang menunggu persetujuan.
              </Card>
            ) : (
              requests.map((r) => {
                const requester = members.find((m) => m.id === r.member_id);
                const isBusy = busyId === r.id;
                return (
                  <Card key={r.id} className="p-4 bg-surface border border-line space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[15px] font-semibold text-ink">{r.title}</span>
                          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[#8FC2EE]/25 text-[#1A4F7C] border border-[#8FC2EE]/40">
                            <Clock size={11} /> Menunggu Persetujuan
                          </span>
                        </div>
                        <span className="text-[11px] text-muted block mt-1">
                          Diusulkan oleh: <b>{requester?.name || "Anggota"}</b> · {r.category}
                        </span>
                      </div>
                      <span className="font-bold text-[15px] text-terra shrink-0">{rp(r.amount)}</span>
                    </div>

                    {r.reason && (
                      <p className="text-[12px] text-ink/80 bg-sand/40 p-2.5 rounded-xl italic">
                        "{r.reason}"
                      </p>
                    )}

                    {/* Tombol Keputusan Orang Tua */}
                    <div className="flex items-center gap-2 pt-2 border-t border-line/50">
                      <Btn
                        disabled={isBusy}
                        className="!h-9 !px-4 text-[12px] flex-1"
                        onClick={() => void handleApproveRequest(r)}
                      >
                        <Check size={14} className="mr-1 inline" /> Setujui & Masukkan Wishlist
                      </Btn>
                      <Btn
                        variant="secondary"
                        disabled={isBusy}
                        className="!h-9 !px-3 text-[12px] text-terra"
                        onClick={() => void handleRejectRequest(r)}
                      >
                        <X size={14} className="mr-1 inline" /> Tolak
                      </Btn>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        ) : (
          /* ================= DAFTAR BARANG WISHLIST ================= */
          <>
            {isLoading ? (
              <p className="text-[13px] text-muted text-center py-6">Memuat…</p>
            ) : isError ? (
              <Card className="p-6 text-center bg-surface border border-line space-y-3">
                <p className="text-[13px] text-muted">Wishlist belum bisa dimuat.</p>
                <Btn variant="secondary" onClick={() => void refetch()}>Coba lagi</Btn>
              </Card>
            ) : shown.length === 0 ? (
              <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">
                {!isParent
                  ? "Belum ada barang impianmu di sini. Kamu bisa mengajukan usulan baru melalui menu Keluarga."
                  : tab === "wanted"
                  ? "Belum ada barang impian. Sentuh Tambah untuk mencatat."
                  : "Belum ada barang yang ditandai sudah dibeli."}
              </Card>
            ) : (
              <ul className="space-y-2">
                {shown.map((item) => {
                  const bought = isBought(item);
                  const by = nameOf(item.member_id);
                  const cat = catName(item.category_id);
                  const wallet = walletName(item.transaction_id);

                  return (
                    <li key={item.id}>
                      <Card className="p-4 bg-surface border border-line space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-[15px] font-semibold text-ink min-w-0 break-words ${bought ? "line-through decoration-ink/30" : ""}`}>
                            {item.name}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {cat && (
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sand text-muted">
                                {cat}
                              </span>
                            )}
                            {/* Di akun anak, tampilkan lencana status barang yang bersih */}
                            {!isParent && (
                              <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${bought ? "bg-sage/15 text-sage" : "bg-[#8FC2EE]/25 text-[#1A4F7C]"}`}>
                                {bought ? "Sudah Dibeli" : "Ingin Dibeli"}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Rincian bila sudah dibeli */}
                        {bought && (
                          <div className="pt-0.5">
                            <div className="text-[16px] font-semibold text-terra">{rp(Number(item.price) || 0)}</div>
                            <div className="text-[12px] text-muted mt-0.5 space-x-1.5">
                              {wallet && <span>Dibayar via <b>{wallet}</b></span>}
                              {item.bought_at && <span>· {shortDate(new Date(item.bought_at))}</span>}
                            </div>
                          </div>
                        )}

                        {/* Informasi penambah (hanya jika ada nama pemohon) */}
                        {isParent && by && (
                          <div className="text-[11px] text-muted">
                            Dicatat untuk: {by}
                          </div>
                        )}

                        {/* TOMBOL AKSI: HANYA MUNCUL DI AKUN ORANG TUA */}
                        {isParent && (
                          <div className="flex items-center gap-2 pt-1 border-t border-line/40">
                            {bought ? (
                              <Btn variant="secondary" disabled={busyId === item.id} className="!h-9 !px-4 text-[13px]" onClick={() => void handleUndoBought(item)}>
                                <Undo2 size={15} className="mr-1.5 inline" />Batalkan Beli
                              </Btn>
                            ) : (
                              <Btn className="!h-9 !px-4 text-[13px]" onClick={() => setBuyingItem(item)}>
                                <Check size={15} className="mr-1.5 inline" />Tandai dibeli
                              </Btn>
                            )}
                            {!bought && (
                              <button type="button" onClick={() => setEditing({ item })} aria-label={`Ubah ${item.name}`} className="ml-auto w-9 h-9 rounded-full bg-sand/60 text-muted flex items-center justify-center">
                                <Pencil size={15} />
                              </button>
                            )}
                            <button type="button" disabled={busyId === item.id} onClick={() => void remove(item)} aria-label={`Hapus ${item.name}`} className={`${bought ? "ml-auto" : ""} w-9 h-9 rounded-full bg-sand/60 text-muted flex items-center justify-center`}>
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </Screen>

      {/* Sheet 1: Tambah / Ubah Barang (Khusus Orang Tua) */}
      {isParent && editing && me && familyId && (
        <ItemSheet
          item={editing.item}
          familyId={familyId}
          memberId={me.id}
          categories={categories}
          onClose={() => setEditing(null)}
          onDone={refresh}
        />
      )}

      {/* Sheet 2: Konfirmasi Beli (Khusus Orang Tua) */}
      {isParent && buyingItem && me && familyId && (
        <ConfirmBuySheet
          item={buyingItem}
          familyId={familyId}
          memberId={me.id}
          wallets={wallets}
          onClose={() => setBuyingItem(null)}
          onDone={refresh}
        />
      )}
    </div>
  );
}

// Form Minimalis: Tambah/Ubah Barang
function ItemSheet({
  item,
  familyId,
  memberId,
  categories,
  onClose,
  onDone,
}: {
  item: WishlistItem | null;
  familyId: string;
  memberId: string;
  categories: { id: string; name: string }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [categoryId, setCategoryId] = useState(item?.category_id ?? categories[0]?.id ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast.error("Isi nama barang dulu."); return; }
    const values = { name: name.trim(), category_id: categoryId || null };
    setBusy(true);

    const res = item
      ? await supabase.from("wishlist_items").update(values).eq("id", item.id).select("id")
      : await supabase.from("wishlist_items").insert({ ...values, family_id: familyId, member_id: memberId }).select("id");

    setBusy(false);
    if (res.error || !res.data?.length) { toast.error("Barang belum bisa disimpan."); return; }
    toast.success(item ? "Barang diperbarui." : "Barang ditambahkan ke wishlist!");
    onDone();
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title={item ? "Ubah Barang" : "Tambah Barang Impian"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nama barang">
          <TextInput placeholder="mis. Kipas angin, Meja kerja" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </Field>

        <div className="space-y-2">
          <div className="text-[14px] text-muted select-none">Kategori Pengeluaran</div>
          <CustomSelect
            value={categoryId}
            onChange={setCategoryId}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            placeholder="Pilih Kategori..."
          />
        </div>

        <Btn type="submit" disabled={busy} className="w-full mt-2">
          {busy ? "Menyimpan…" : "Simpan Barang"}
        </Btn>
      </form>
    </Sheet>
  );
}

// Modal Konfirmasi Beli: Input Harga + Pilih Dompet
function ConfirmBuySheet({
  item,
  familyId,
  memberId,
  wallets,
  onClose,
  onDone,
}: {
  item: WishlistItem;
  familyId: string;
  memberId: string;
  wallets: { id: string | number; name: string; color?: string }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [price, setPrice] = useState("");
  const [walletId, setWalletId] = useState(wallets[0] ? String(wallets[0].id) : "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseAmount(price);
    if (amount <= 0) { toast.error("Masukkan harga beli yang valid."); return; }
    if (!walletId) { toast.error("Pilih dompet pembayaran."); return; }

    setBusy(true);

    const today = toISODate(new Date());
    const txRes = await supabase
      .from("transactions")
      .insert({
        family_id: familyId,
        wallet_id: walletId,
        category_id: item.category_id || null,
        member_id: memberId,
        type: "expense",
        amount,
        fee: 0,
        note: `Beli Wishlist: ${item.name}`,
        date: today,
      })
      .select("id")
      .single();

    if (txRes.error || !txRes.data?.id) {
      setBusy(false);
      toast.error("Gagal mencatat transaksi pengeluaran.");
      return;
    }

    const wlRes = await supabase
      .from("wishlist_items")
      .update({
        status: "bought",
        price: amount,
        bought_at: today,
        transaction_id: txRes.data.id,
      })
      .eq("id", item.id);

    setBusy(false);

    if (wlRes.error) {
      toast.error("Gagal memperbarui status barang.");
      return;
    }

    toast.success("Barang dibeli & pengeluaran tercatat!");
    onDone();
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title="Konfirmasi Pembelian">
      <form onSubmit={submit} className="space-y-4">
        <div className="p-3 rounded-2xl bg-sand/50 text-[13px] text-ink font-medium">
          Membeli: <span className="font-semibold text-terra">{item.name}</span>
        </div>

        <Field label="Harga Pembelian Riil (Rp)">
          <TextInput
            inputMode="numeric"
            placeholder="0"
            value={price}
            onChange={(e) => setPrice(fmtAmountInput(e.target.value))}
            className="bg-surface"
          />
        </Field>

        <div className="space-y-2">
          <div className="text-[14px] text-muted select-none">Potong dari Dompet</div>
          <CustomSelect
            value={walletId}
            onChange={setWalletId}
            options={wallets.map((w) => ({
              value: String(w.id),
              label: w.name,
              color: w.color,
            }))}
            placeholder="Pilih Dompet..."
          />
        </div>

        <Btn type="submit" disabled={busy} className="w-full mt-2">
          {busy ? "Menyimpan Transaksi…" : "Beli & Potong Saldo"}
        </Btn>
      </form>
    </Sheet>
  );
}
