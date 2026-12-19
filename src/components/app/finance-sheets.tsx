import { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { applyOptimisticTx } from "@/lib/finance-optimistic";
import { rpShort, toISODate, parseAmount } from "@/lib/format";
import type { Category, Tx, Wallet } from "@/lib/data";
import { Btn, CustomSelect, Field, Select, Sheet, TextInput } from "@/components/app/ui";
import { CustomKeyboard, type KeyboardMode } from "./custom-keyboard";

type NewTx = Omit<Tx, "id" | "created_at"> & Partial<Pick<Tx, "id" | "created_at">>;
type Me = { id: string; family_id: string };
type WalletBalance = { id: string; balance: number };

const dateClass = "block appearance-none text-left leading-[3rem] min-w-0 [&::-webkit-date-and-time-value]:text-left";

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

/** Helper styling spotlight untuk kolom aktif */
const getSpotlightClass = (isActive: boolean) =>
  `cursor-pointer transition-all duration-300 ${
    isActive
      ? "relative z-[89] ring-2 ring-terra bg-surface shadow-[0_0_30px_rgba(184,80,66,0.4)] scale-[1.02]"
      : "bg-surface"
  }`;

/** Helper untuk menggulir kolom ke posisi aman di atas custom keyboard */
function scrollFieldAboveKeyboard(targetEl: HTMLElement | null | undefined) {
  if (!targetEl) return;
  setTimeout(() => {
    const KEYBOARD_HEIGHT = 290;
    const rect = targetEl.getBoundingClientRect();
    const availableHeight = window.innerHeight - KEYBOARD_HEIGHT;
    // Posisikan elemen sekitar 35-40% dari atas area bebas pandang
    const targetY = Math.max(70, availableHeight * 0.38);
    const scrollDiff = rect.top - targetY;

    const scrollContainer = targetEl.closest<HTMLElement>(".overflow-y-auto") || window;
    scrollContainer.scrollBy({
      top: scrollDiff,
      behavior: "smooth",
    });
  }, 160);
}

export function CatatSheet({ onClose, me, wallets, categories, walletBalances }: {
  onClose: () => void; me: Me; wallets: Wallet[]; categories: Category[]; walletBalances: WalletBalance[];
}) {
  const qc = useQueryClient();
  const [txType, setTxType] = useState<"expense" | "income">("expense");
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

  // Keyboard & Spotlight State
  const [activeField, setActiveField] = useState<string | null>(null);
  const [keyboardConfig, setKeyboardConfig] = useState<{
    open: boolean;
    mode: KeyboardMode;
    title: string;
    isCurrency: boolean;
    value: string;
    onChange: (val: string) => void;
  }>({
    open: false,
    mode: "numeric",
    title: "",
    isCurrency: false,
    value: "",
    onChange: () => {},
  });

  const openInputKeyboard = (
    fieldId: string,
    mode: KeyboardMode,
    title: string,
    isCurrency: boolean,
    val: string,
    onChange: (v: string) => void,
    targetEl?: HTMLElement | null
  ) => {
    setActiveField(fieldId);
    setKeyboardConfig({ open: true, mode, title, isCurrency, value: val, onChange });
    scrollFieldAboveKeyboard(targetEl);
  };

  const closeKeyboard = () => {
    setActiveField(null);
    setKeyboardConfig((prev) => ({ ...prev, open: false }));
  };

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
      closeKeyboard();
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
      closeKeyboard();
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
    closeKeyboard();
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
    onClose();
  }

  return (
    <Sheet
      open={true}
      onClose={onClose}
      title="Catat Transaksi"
      className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px] !pb-10 overscroll-contain"
    >
      <form
        onSubmit={submit}
        className="space-y-4 transition-[padding] duration-300"
        style={{
          paddingBottom: keyboardConfig.open ? "320px" : "80px",
        }}
      >
        <div className="flex rounded-full bg-sand/60 p-1">
          <button
            type="button"
            onClick={() => setTxType("expense")}
            className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
              txType === "expense" ? "bg-terra text-white shadow-sm" : "text-muted"
            }`}
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setTxType("income")}
            className={`flex-1 py-2 text-[13px] font-semibold rounded-full transition-colors ${
              txType === "income" ? "bg-sage text-white shadow-sm" : "text-muted"
            }`}
          >
            Pemasukan
          </button>
        </div>

        <Field label="Tanggal Transaksi">
          <TextInput
            required
            type="date"
            className={dateClass}
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
          />
        </Field>

        {/* 1. NOMINAL: Keyboard Numeric + Spotlight */}
        <Field label="Nominal (Rp)">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="0"
            value={txAmount}
            onClick={(e) =>
              openInputKeyboard(
                "catat_amount",
                "numeric",
                "Nominal Transaksi",
                true,
                txAmount,
                setTxAmount,
                e.currentTarget
              )
            }
            className={getSpotlightClass(activeField === "catat_amount")}
          />
        </Field>

        <div className="space-y-2">
          <label className="block text-[14px] text-muted">Pilih Dompet / Akun</label>
          <CustomSelect
            value={txWalletId}
            onChange={setTxWalletId}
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
            <label className="text-[13px] font-semibold text-muted">
              Kategori {txType === "income" ? "Pemasukan" : "Pengeluaran"}
            </label>
            <div className="flex items-center gap-2.5">
              {!isAddingCat && !isEditingCat && txCatId && (
                <button
                  type="button"
                  onClick={() => {
                    const current = catList.find((c) => c.id === txCatId);
                    setEditCatName(current?.name || "");
                    setIsEditingCat(true);
                  }}
                  className="text-[12px] font-medium text-muted hover:text-ink transition-colors"
                >
                  ✎ Ubah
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
                className="text-[12px] font-semibold text-terra hover:underline"
              >
                {isAddingCat ? "Batal" : "+ Tambah"}
              </button>
            </div>
          </div>

          {isAddingCat ? (
            <div className="flex gap-2">
              <TextInput
                readOnly
                inputMode="none"
                placeholder={txType === "income" ? "Nama kategori baru..." : "Nama kategori baru..."}
                value={newCatName}
                onClick={(e) =>
                  openInputKeyboard(
                    "catat_new_cat",
                    "text",
                    "Nama Kategori",
                    false,
                    newCatName,
                    setNewCatName,
                    e.currentTarget
                  )
                }
                className={getSpotlightClass(activeField === "catat_new_cat")}
              />
              <Btn
                type="button"
                disabled={creatingCat || !newCatName.trim()}
                onClick={handleAddCategory}
                className="shrink-0 px-4"
              >
                {creatingCat ? "..." : "Simpan"}
              </Btn>
            </div>
          ) : isEditingCat ? (
            <div className="flex gap-2">
              <TextInput
                readOnly
                inputMode="none"
                placeholder="Ubah nama kategori..."
                value={editCatName}
                onClick={(e) =>
                  openInputKeyboard(
                    "catat_edit_cat",
                    "text",
                    "Ubah Nama Kategori",
                    false,
                    editCatName,
                    setEditCatName,
                    e.currentTarget
                  )
                }
                className={getSpotlightClass(activeField === "catat_edit_cat")}
              />
              <Btn
                type="button"
                variant="ghost"
                onClick={() => setIsEditingCat(false)}
                className="shrink-0 px-3"
              >
                Batal
              </Btn>
              <Btn
                type="button"
                disabled={updatingCat || !editCatName.trim()}
                onClick={handleUpdateCategory}
                className="shrink-0 px-4"
              >
                {updatingCat ? "..." : "Simpan"}
              </Btn>
            </div>
          ) : (
            <CustomSelect
              value={txCatId}
              onChange={setTxCatId}
              placeholder="Pilih Kategori..."
              options={catList
                .filter((c) => !c.kind || c.kind === txType)
                .map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
            />
          )}
        </div>

        {/* 2. CATATAN: Keyboard QWERTY + Spotlight */}
        <Field label="Catatan / Keperluan">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="Contoh: Belanja mingguan"
            value={txNote}
            onClick={(e) =>
              openInputKeyboard(
                "catat_note",
                "text",
                "Catatan Transaksi",
                false,
                txNote,
                setTxNote,
                e.currentTarget
              )
            }
            className={getSpotlightClass(activeField === "catat_note")}
          />
        </Field>

        <Btn type="submit" className="w-full">Simpan Transaksi</Btn>
      </form>

      <CustomKeyboard
        open={keyboardConfig.open}
        mode={keyboardConfig.mode}
        isCurrency={keyboardConfig.isCurrency}
        title={keyboardConfig.title}
        value={
          activeField === "catat_amount"
            ? txAmount
            : activeField === "catat_note"
            ? txNote
            : activeField === "catat_new_cat"
            ? newCatName
            : activeField === "catat_edit_cat"
            ? editCatName
            : keyboardConfig.value
        }
        onChange={(val) => {
          if (activeField === "catat_amount") setTxAmount(val);
          else if (activeField === "catat_note") setTxNote(val);
          else if (activeField === "catat_new_cat") setNewCatName(val);
          else if (activeField === "catat_edit_cat") setEditCatName(val);
        }}
        onClose={closeKeyboard}
      />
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

  const [activeField, setActiveField] = useState<string | null>(null);
  const [keyboardConfig, setKeyboardConfig] = useState<{
    open: boolean;
    mode: KeyboardMode;
    title: string;
    isCurrency: boolean;
  }>({
    open: false,
    mode: "numeric",
    title: "",
    isCurrency: true,
  });

    const openInputKeyboard = (
    fieldId: string,
    mode: KeyboardMode,
    title: string,
    isCurrency: boolean,
    targetEl?: HTMLElement | null
  ) => {
    setActiveField(fieldId);
    setKeyboardConfig({ open: true, mode, title, isCurrency });
    scrollFieldAboveKeyboard(targetEl);
  };


  const closeKeyboard = () => {
    setActiveField(null);
    setKeyboardConfig((prev) => ({ ...prev, open: false }));
  };

  const save = useOptimisticTx("Transfer berhasil dicatat!", "Gagal memproses transfer.");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trFromId || !trToId || !trAmount) return;
    if (trFromId === trToId) {
      toast.error("Dompet asal dan tujuan harus berbeda.");
      return;
    }
    closeKeyboard();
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
    onClose();
  }

  return (
    <Sheet
      open={true}
      onClose={onClose}
      title="Transfer Antar Dompet"
      className="top-16 max-h-[calc(100dvh-64px)] rounded-t-[24px] !pb-10 overscroll-contain"
    >
      <form
        onSubmit={submit}
        className="space-y-4 transition-[padding] duration-300"
        style={{
          paddingBottom: keyboardConfig.open ? "320px" : "80px",
        }}
      >
        <Field label="Tanggal Transfer">
          <TextInput
            required
            type="date"
            className={dateClass}
            value={trDate}
            onChange={(e) => setTrDate(e.target.value)}
          />
        </Field>

        <Field label="Dari Dompet">
          <Select value={trFromId} onChange={(e) => setTrFromId(e.target.value)}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({rpShort(walletBalances.find((i) => i.id === w.id)?.balance ?? 0)})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Ke Dompet">
          <Select value={trToId} onChange={(e) => setTrToId(e.target.value)}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
        </Field>

        {/* NOMINAL TRANSFER: Numeric + Spotlight */}
        <Field label="Nominal Transfer (Rp)">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="0"
            value={trAmount}
            onClick={(e) =>
              openInputKeyboard(
                "tr_amount",
                "numeric",
                "Nominal Transfer",
                true,
                e.currentTarget
              )
            }
            className={getSpotlightClass(activeField === "tr_amount")}
          />
        </Field>

        {/* BIAYA ADMIN: Numeric + Spotlight */}
        <Field label="Biaya Admin (opsional)">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="0"
            value={trFee}
            onClick={(e) =>
              openInputKeyboard(
                "tr_fee",
                "numeric",
                "Biaya Admin",
                true,
                e.currentTarget
              )
            }
            className={getSpotlightClass(activeField === "tr_fee")}
          />
        </Field>

        {/* CATATAN: QWERTY + Spotlight */}
        <Field label="Catatan">
          <TextInput
            readOnly
            inputMode="none"
            placeholder="Contoh: Isi saldo dompet harian"
            value={trNote}
            onClick={(e) =>
              openInputKeyboard(
                "tr_note",
                "text",
                "Catatan Transfer",
                false,
                e.currentTarget
              )
            }
            className={getSpotlightClass(activeField === "tr_note")}
          />
        </Field>

        <Btn type="submit" className="w-full">Kirim Transfer</Btn>
      </form>

      <CustomKeyboard
        open={keyboardConfig.open}
        mode={keyboardConfig.mode}
        isCurrency={keyboardConfig.isCurrency}
        title={keyboardConfig.title}
        value={
          activeField === "tr_amount"
            ? trAmount
            : activeField === "tr_fee"
            ? trFee
            : activeField === "tr_note"
            ? trNote
            : ""
        }
        onChange={(val) => {
          if (activeField === "tr_amount") setTrAmount(val);
          else if (activeField === "tr_fee") setTrFee(val);
          else if (activeField === "tr_note") setTrNote(val);
        }}
        onClose={closeKeyboard}
      />
    </Sheet>
  );
}
