import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import { WISHLIST_KEY, isBought, wishlistQuery, wishlistTotals, type WishlistItem } from "@/lib/wishlist";
import { fmtAmountInput, parseAmount, rp, shortDate, toISODate } from "@/lib/format";
import { Btn, Card, CustomSelect, Field, Screen, Sheet, TextInput } from "@/components/app/ui";
import { Money } from "@/components/app/money";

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
  const [tab, setTab] = useState<"wanted" | "bought">("wanted");
  const [showRequestsPopup, setShowRequestsPopup] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [buyingItem, setBuyingItem] = useState<WishlistItem | null>(null);
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null);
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
  // Akun Orang Tua: menampilkan sesuai tab yang dipilih (Ingin / Sudah)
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

  // Setujui Permintaan Usulan Barang
  async function approveRequest(req: any) {
    if (!familyId) return;
    setBusyId(req.id);

    // 1. Perbarui status permintaan menjadi approved
    const { error: reqErr } = await supabase
      .from("requests")
      .update({ status: "approved" })
      .eq("id", req.id);

    if (reqErr) {
      setBusyId(null);
      toast.error("Gagal menyetujui permintaan.");
      return;
    }

    // 2. Cari kategori yang cocok jika ada
    const matchedCategory = categories.find(
      (c) => c.name.toLowerCase() === (req.category || "").toLowerCase()
    );

    // 3. Masukkan ke wishlist_items sebagai barang 'wanted'
    const { error: wishErr } = await (supabase.from("wishlist_items") as any).insert({
      family_id: familyId,
      member_id: req.member_id,
      name: req.title,
      price: 0,
      note: req.reason ? `Usulan: ${req.reason}` : "",
      status: "wanted",
      ...(matchedCategory ? { category_id: matchedCategory.id } : {}),
    });

    setBusyId(null);
    if (wishErr) {
      toast.error("Status disetujui, namun gagal memasukkan ke wishlist.");
      return;
    }

    toast.success(`Usulan "${req.title}" disetujui & masuk ke Wishlist!`);
    refresh();
  }

  // Tolak Permintaan Usulan Barang
  async function rejectRequest(reqId: string) {
    setBusyId(reqId);
    const { error } = await supabase
      .from("requests")
      .update({ status: "rejected" })
      .eq("id", reqId);

    setBusyId(null);
    if (error) {
      toast.error("Gagal menolak permintaan.");
      return;
    }
    toast.success("Permintaan telah ditolak.");
    refresh();
  }

  // Batalkan status pembelian (Undo)
  async function undo(item: WishlistItem) {
    setBusyId(item.id);

    if (item.transaction_id) {
      await supabase.from("transactions").delete().eq("id", item.transaction_id);
    }

    const { error } = await (supabase.from("wishlist_items") as any)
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
                <span className="text-[15px] font-semibold text-sage mt-1 block"><Money value={totals.boughtTotal} /></span>
              </Card>
            </div>

            {/* Spanduk Notifikasi Permintaan Baru + Menu Melayang */}
            {requests.length > 0 && (
              <div className="relative">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setShowRequestsPopup((prev) => !prev)}
                  className="w-full text-left bg-[#8FC2EE]/20 border border-[#8FC2EE]/50 rounded-2xl p-3 flex items-center justify-between text-[12px] text-ink active:opacity-85 transition-opacity cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#1A4F7C] shrink-0 animate-pulse" />
                    <span className="truncate">
                      Ada <b>{requests.length}</b> permintaan usulan barang dari keluarga
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRequestsPopup((prev) => !prev);
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#1A4F7C] text-white font-semibold text-[11px] shrink-0 ml-2 hover:bg-[#153D5E] transition-colors flex items-center gap-1 shadow-sm"
                  >
                    <span>Lihat</span>
                    <span className="text-[9px]">{showRequestsPopup ? "▲" : "▼"}</span>
                  </button>
                </div>

                {/* Kartu Daftar Permintaan Melayang */}
                {showRequestsPopup && (
                  <>
                    {/* Penutup transparan di luar menu */}
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowRequestsPopup(false)}
                    />
                
                    {/* Posisi absolute tepat di bawah spanduk */}
                    <div className="absolute top-full left-0 right-0 mt-2 p-3 bg-surface border border-[#8FC2EE]/50 rounded-2xl shadow-xl z-40 space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center justify-between pb-1 border-b border-line/40">
                        <span className="text-[12px] font-semibold text-ink">Daftar Usulan Menunggu</span>
                        <span className="text-[11px] text-muted">{requests.length} usulan</span>
                      </div>
                
                      <div className="space-y-2 max-h-[260px] overflow-y-auto no-scrollbar pr-0.5">
                        {requests.map((r) => {
                          const requester = members.find((m) => m.id === r.member_id);
                          const isBusy = busyId === r.id;
                          return (
                            <div key={r.id} className="p-2.5 bg-sand/30 rounded-xl border border-line/50 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="text-[13px] font-semibold text-ink block truncate">{r.title}</span>
                                  <span className="text-[11px] text-muted block mt-0.5">
                                    Oleh <b>{requester?.name || "Anggota"}</b> · {r.category}
                                  </span>
                                </div>
                                <span className="font-bold text-[13px] text-terra shrink-0"><Money value={r.amount} /></span>
                              </div>
                
                              {r.reason && (
                                <p className="text-[11px] text-ink/80 bg-surface/80 p-1.5 rounded-lg italic">
                                  "{r.reason}"
                                </p>
                              )}
                
                              <div className="flex items-center justify-end gap-2 pt-1 border-t border-line/30">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => rejectRequest(r.id)}
                                  className="px-2.5 py-1 text-[11px] font-medium text-muted hover:text-ink transition-colors"
                                >
                                  Tolak
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => approveRequest(r)}
                                  className="px-3 py-1 text-[11px] font-semibold bg-terra text-white rounded-lg hover:bg-terra/90 transition-colors shadow-sm"
                                >
                                  {isBusy ? "Memproses…" : "Setujui & Masuk Wishlist"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}


            {/* Tab Pilihan Orang Tua (Model Kapsul Rata Kanan-Kiri) */}
            <div className="flex rounded-full bg-sand/60 p-1 border border-line/60">
              <button
                type="button"
                onClick={() => setTab("wanted")}
                className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
                  tab === "wanted" ? "bg-terra text-white shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                Ingin dibeli ({totals.wantedCount})
              </button>
              <button
                type="button"
                onClick={() => setTab("bought")}
                className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
                  tab === "bought" ? "bg-terra text-white shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                Sudah dibeli ({totals.boughtCount})
              </button>
            </div>
          </>
        )}

        {/* ================= DAFTAR BARANG (AKUN ORANG TUA & ANAK) ================= */}
        <div className="space-y-2.5">
          {isLoading ? (
            <Card className="p-8 text-center text-[13px] text-muted bg-surface border border-line">Memuat daftar wishlist…</Card>
          ) : isError ? (
            <Card className="p-6 text-center text-[13px] text-terra bg-surface border border-line space-y-2">
              <p>Wishlist belum bisa dimuat.</p>
              <Btn onClick={() => refetch()} className="mx-auto !h-8 !px-3 text-xs">Coba lagi</Btn>
            </Card>
          ) : shown.length === 0 ? (
            <Card className="p-8 text-center text-[13px] text-muted bg-surface border border-line">
              {!isParent ? (
                "Belum ada barang impian Anda. Usulkan barang baru lewat menu Keluarga › Permintaan."
              ) : tab === "wanted" ? (
                "Belum ada barang impian keluarga. Tekan tombol + Tambah di atas untuk mulai mencatat."
              ) : (
                "Belum ada barang yang ditandai sudah dibeli."
              )}
            </Card>
          ) : (
          shown.map((item) => {
              const bought = isBought(item);
              const isBusy = busyId === item.id;
              const owner = nameOf(item.member_id);
              const category = catName((item as any).category_id);
              const wallet = walletName((item as any).transaction_id);
              const isBuyingThis = buyingItem?.id === item.id;
              const isEditingThis = editingItem?.id === item.id;
            
              return (
                <Card key={item.id} className="p-3.5 bg-surface border border-line space-y-3">
                  {/* Baris Informasi Barang & Tombol Aksi */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className={`text-[14px] font-semibold leading-snug break-words ${bought ? "text-muted line-through" : "text-ink"}`}>
                        {item.name}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-muted">
                        {category && (
                          <span className="bg-sand/60 px-1.5 py-0.5 rounded text-ink/80 font-medium">
                            {category}
                          </span>
                        )}
                        {owner && isParent && (
                          <span>oleh <b>{owner}</b></span>
                        )}
                        {bought && item.bought_at && (
                          <span>· Beli {shortDate(new Date(item.bought_at))}</span>
                        )}
                        {bought && wallet && (
                          <span>· via <b>{wallet}</b></span>
                        )}
                      </div>

                      {bought && item.price > 0 && (
                        <p className="text-[13px] font-bold text-sage mt-1"><Money value={item.price} /></p>
                      )}
                    </div>

                    {/* Tombol Aksi Orang Tua */}
                    {isParent && (
                      <div className="flex items-center gap-1 shrink-0">
                        {bought ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => undo(item)}
                              title="Batal beli & pulihkan saldo"
                              className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-sand/40 transition-colors"
                            >
                              <Undo2 size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => remove(item)}
                              title="Hapus"
                              className="p-1.5 rounded-full text-muted hover:text-terra hover:bg-terra/10 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setBuyingItem(null);
                                setEditingItem(isEditingThis ? null : item);
                              }}
                              title="Ubah & Hapus"
                              className={`p-1.5 rounded-full transition-colors ${
                                isEditingThis
                                  ? "text-ink bg-sand"
                                  : "text-muted hover:text-ink hover:bg-sand/40"
                              }`}
                            >
                              <Pencil size={15} />
                            </button>
                            <Btn
                              disabled={isBusy}
                              onClick={() => {
                                setEditingItem(null);
                                setBuyingItem(isBuyingThis ? null : item);
                              }}
                              className="!h-8 !px-3 text-[12px] !bg-sage hover:!bg-sage/90"
                            >
                              <Check size={14} className="mr-1 inline" /> Beli
                            </Btn>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {isBuyingThis && (
                    <BuyWishlistInline
                      item={item}
                      wallets={wallets}
                      familyId={familyId ?? ""}
                      memberId={me?.id ?? ""}
                      onClose={() => setBuyingItem(null)}
                      onDone={refresh}
                    />
                  )}

                  {isEditingThis && (
                    <EditWishlistInline
                      item={item}
                      familyId={familyId ?? ""}
                      categories={categories}
                      onClose={() => setEditingItem(null)}
                      onDone={refresh}
                      onDelete={(targetItem) => {
                        setEditingItem(null);
                        void remove(targetItem);
                      }}
                    />
                  )}
                </Card>
              );
            })
          )}
        </div>

        {/* Modal Tambah / Edit Barang (Nama + Kategori Saja) */}
        {editing && (
          <WishlistFormSheet
            item={editing.item}
            familyId={familyId ?? ""}
            memberId={me?.id ?? ""}
            categories={categories}
            onClose={() => setEditing(null)}
            onDone={refresh}
          />
        )}

      </Screen>
    </div>
  );
}

// ================= MODAL TAMBAH / UBAH BARANG =================
function WishlistFormSheet({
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
  const [categoryId, setCategoryId] = useState((item as any)?.category_id ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast.error("Isi nama barang dulu."); return; }
    const values = {
      name: name.trim(),
      // Kirim kategori hanya bila dipilih atau sebelumnya sudah ada.
      ...(categoryId || item?.category_id ? { category_id: categoryId || null } : {}),
    };
    setBusy(true);

    const res = item
      ? await (supabase.from("wishlist_items") as any).update(values).eq("id", item.id).select("id")
      : await (supabase.from("wishlist_items") as any).insert({ ...values, family_id: familyId, member_id: memberId }).select("id");

    setBusy(false);
    if (res.error || !res.data?.length) { toast.error("Barang belum bisa disimpan."); return; }
    toast.success(item ? "Barang diperbarui." : "Barang ditambahkan ke wishlist!");
    onDone();
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title={item ? "Ubah Barang" : "Tambah Barang Impian"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nama Barang Impian">
          <TextInput
            placeholder="mis. Sepeda Listrik, Meja Belajar"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </Field>

        <div className="space-y-2">
          <div className="text-[14px] text-muted select-none">Kategori Pengeluaran (Opsional)</div>
          <CustomSelect
            value={categoryId}
            onChange={setCategoryId}
            options={[
              { value: "", label: "Tanpa Kategori" },
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            placeholder="Pilih Kategori Pengeluaran..."
          />
        </div>

        <Btn type="submit" disabled={busy} className="w-full mt-2">
          {busy ? "Menyimpan…" : item ? "Simpan Perubahan" : "Tambahkan"}
        </Btn>
      </form>
    </Sheet>
  );
}

// ================= FORM KONFIRMASI BELI (MENEMPEL DI BAWAH KARTU BARANG) =================
function BuyWishlistInline({
  item,
  wallets,
  familyId,
  memberId,
  onClose,
  onDone,
}: {
  item: WishlistItem;
  wallets: { id: string; name: string; color?: string }[];
  familyId: string;
  memberId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amountStr, setAmountStr] = useState(item.price > 0 ? fmtAmountInput(String(item.price)) : "");
  const [walletId, setWalletId] = useState(wallets[0]?.id ? String(wallets[0].id) : "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseAmount(amountStr);
    if (amount <= 0) { toast.error("Masukkan nominal harga pembelian."); return; }
    if (!walletId) { toast.error("Pilih dompet sumber dana."); return; }

    setBusy(true);
    const today = toISODate(new Date());

    // 1. Catat transaksi pengeluaran otomatis
    const txRes = await supabase.from("transactions").insert({
      family_id: familyId,
      member_id: memberId,
      wallet_id: walletId,
      category_id: (item as any).category_id || null,
      type: "expense",
      amount,
      date: today,
      note: `Beli Wishlist: ${item.name}`,
    }).select("id").single();

    if (txRes.error || !txRes.data) {
      setBusy(false);
      toast.error("Gagal mencatat transaksi pengeluaran.");
      return;
    }

    // 2. Perbarui status barang menjadi 'bought'
    const wishRes = await (supabase.from("wishlist_items") as any)
      .update({
        status: "bought",
        price: amount,
        bought_at: today,
        transaction_id: txRes.data.id,
      })
      .eq("id", item.id);

    setBusy(false);

    if (wishRes.error) {
      // Batalkan transaksi agar saldo tidak terpotong tanpa status "dibeli".
      const rollback = await supabase.from("transactions").delete().eq("id", txRes.data.id).select("id");
      toast.error(
        rollback.error || !rollback.data?.length
          ? "Status barang gagal diperbarui. Hapus transaksinya di menu Transaksi."
          : "Pembelian gagal disimpan. Saldo tidak dipotong.",
      );
      return;
    }

    toast.success(`"${item.name}" ditandai sudah dibeli & saldo terpotong!`);
    onDone();
    onClose();
  }

  return (
    <form onSubmit={submit} className="pt-2.5 border-t border-line/60 space-y-2.5 animate-in fade-in duration-150">
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span className="font-semibold text-ink">Catat Pembelian Barang Ini</span>
        <button
          type="button"
          onClick={onClose}
          className="hover:text-terra transition-colors"
        >
          Tutup ✕
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="text-[11px] text-muted font-medium block">Harga Beli (Rp)</label>
          <TextInput
            inputMode="numeric"
            placeholder="0"
            value={amountStr}
            onChange={(e) => setAmountStr(fmtAmountInput(e.target.value))}
            required
            className="!h-8 text-[12px]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-muted font-medium block">Potong dari Dompet</label>
          <CustomSelect
            value={walletId}
            onChange={setWalletId}
            options={wallets.map((w) => ({
              value: String(w.id),
              label: w.name,
              ...(w.color ? { color: w.color } : {}),
            }))}
            placeholder="Pilih Dompet..."
            buttonClassName="!h-8 text-[12px]"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="submit"
          disabled={busy}
          className="px-3 py-1.5 text-[11px] font-semibold bg-sage text-white rounded-lg hover:bg-sage/90 transition-colors shadow-sm"
        >
          {busy ? "Memproses…" : "Setuju & Potong Saldo"}
        </button>
      </div>
    </form>
  );
}

// ================= FORM UBAH BARANG (MENEMPEL DI BAWAH KARTU BARANG) =================
function EditWishlistInline({
  item,
  familyId,
  categories,
  onClose,
  onDone,
  onDelete,
}: {
  item: WishlistItem;
  familyId: string;
  categories: { id: string; name: string }[];
  onClose: () => void;
  onDone: () => void;
  onDelete: (item: WishlistItem) => void;
}) {
  const [name, setName] = useState(item.name ?? "");
  const [categoryId, setCategoryId] = useState((item as any)?.category_id ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Isi nama barang dulu.");
      return;
    }
    setBusy(true);

    const { error } = await (supabase.from("wishlist_items") as any)
      .update({
        name: name.trim(),
        ...(categoryId || item.category_id ? { category_id: categoryId || null } : {}),
      })
      .eq("id", item.id);

    setBusy(false);
    if (error) {
      toast.error("Gagal memperbarui barang.");
      return;
    }

    toast.success("Barang berhasil diperbarui!");
    onDone();
    onClose();
  }

  return (
    <form
      onSubmit={submit}
      className="pt-2.5 border-t border-line/60 space-y-2.5 animate-in fade-in duration-150"
    >
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span className="font-semibold text-ink">Ubah Barang</span>
        <button
          type="button"
          onClick={onClose}
          className="hover:text-terra transition-colors"
        >
          Tutup ✕
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="text-[11px] text-muted font-medium block">Nama Barang</label>
          <TextInput
            placeholder="mis. Sepeda Listrik"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="!h-8 text-[12px]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-muted font-medium block">Kategori Pengeluaran</label>
          <CustomSelect
            value={categoryId}
            onChange={setCategoryId}
            options={[
              { value: "", label: "Tanpa Kategori" },
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            placeholder="Pilih Kategori..."
            buttonClassName="!h-8 text-[12px]"
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        {/* Tombol Hapus berada di dalam form sebelah kiri */}
        <button
          type="button"
          onClick={() => onDelete(item)}
          className="h-8 px-2.5 text-[12px] font-medium text-terra hover:bg-terra/10 rounded-full transition-colors flex items-center gap-1"
        >
          <Trash2 size={13} />
          <span>Hapus</span>
        </button>

        {/* Tombol Batal & Simpan di sebelah kanan */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 text-[12px] font-medium text-muted hover:text-ink rounded-full border border-line bg-surface transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-8 px-4 text-[12px] font-semibold text-white bg-terra hover:bg-terra/90 rounded-full transition-colors disabled:opacity-50"
          >
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
        </div>
      </div>
    </form>
  );
}
