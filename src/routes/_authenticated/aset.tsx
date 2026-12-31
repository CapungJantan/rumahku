import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowLeft,
  Car,
  ChartLine,
  Check,
  Gem,
  House,
  LayoutGrid,
  Package,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Smartphone,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/data";
import { financeQuery } from "@/lib/finance.functions";
import {
  ASSET_CATEGORIES,
  ASSETS_KEY,
  PRESETS,
  assetValue,
  assetsQuery,
  goldPriceQuery,
  goldValue,
  isMissingTable,
  proposedTotal,
  type Asset,
  type AssetCategory,
  type AssetExpense,
  type ExpenseKind,
} from "@/lib/assets";
import { fmtAmountInput, parseAmount, parseDate, shortDate, toISODate } from "@/lib/format";
import { Btn, Card, Field, Screen, Select, Sheet, TextInput } from "@/components/app/ui";
import { Money } from "@/components/app/money";

const CATEGORY_ICONS = {
  semua: { Icon: LayoutGrid, color: "text-ink" },
  emas: { Icon: Gem, color: "text-[#BA7517]" },
  properti: { Icon: House, color: "text-[#1D9E75]" },
  kendaraan: { Icon: Car, color: "text-[#378ADD]" },
  investasi: { Icon: ChartLine, color: "text-[#7F77DD]" },
  elektronik: { Icon: Smartphone, color: "text-[#D4537E]" },
  lainnya: { Icon: Package, color: "text-muted" },
};

export const Route = createFileRoute("/_authenticated/aset")({
  head: () => ({
    meta: [
      { title: "Aset · Ruma" },
      {
        name: "description",
        content: "Aset keluarga: emas, properti, kendaraan, investasi, perawatan dan pajaknya.",
      },
    ],
  }),
  component: AsetPage,
});

const dateClass = "block appearance-none min-w-0";
const label = (c: AssetCategory) => ASSET_CATEGORIES.find((x) => x.id === c)?.label ?? c;
const fail = (e: { message: string }) =>
  toast.error(
    e.message.includes("row-level") ? "Hanya orang tua yang bisa mengubah aset." : e.message,
  );

function AsetPage() {
  const qc = useQueryClient();
  const { data: fin } = useQuery(financeQuery());
  const isParent = fin?.me.role === "parent";
  const q = useQuery({ ...assetsQuery(), enabled: isParent });
  const gold = useQuery(goldPriceQuery());
  const [filter, setFilter] = useState<AssetCategory | "semua">("semua");
  const [editing, setEditing] = useState<Asset | "new" | null>(null);
  const [adding, setAdding] = useState<{ asset: Asset; kind: ExpenseKind } | null>(null);
  const [finishing, setFinishing] = useState<AssetExpense | null>(null);

  const price = gold.data?.price ?? null;
  const assets = q.data?.assets ?? [];
  const expenses = q.data?.expenses ?? [];
  const shown = filter === "semua" ? assets : assets.filter((a) => a.category === filter);
  const total = assets.reduce((s, a) => s + assetValue(a, price), 0);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["keuangan"] });
    void qc.invalidateQueries({ queryKey: ["beranda"] });
  };

  async function remove(table: "assets" | "asset_expenses", id: string, question: string) {
    if (!confirm(question)) return;
    const { data, error } = await db.from(table).delete().eq("id", id).select("id");
    if (error || !data?.length) {
      toast.error("Gagal menghapus.");
      return;
    }
    toast.success("Dihapus.");
    void qc.invalidateQueries({ queryKey: ASSETS_KEY });
  }

  return (
    <div className="mx-auto">
      <Screen className="space-y-4">
        <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
          <Link
            to="/keuangan"
            aria-label="Kembali"
            className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold text-ink leading-tight">Aset</h1>
            <p className="text-[12px] text-muted truncate">Harta, perawatan & pajak</p>
          </div>
          {isParent && q.data && (
            <Btn className="!h-10 !px-4 text-[13px] shrink-0" onClick={() => setEditing("new")}>
              <Plus size={15} className="mr-1 inline" />
              Tambah
            </Btn>
          )}
        </div>

        <Card className="p-4 border border-line space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted font-semibold uppercase">
              Harga emas Antam 24K / gram
            </span>
            <button
              onClick={() => void gold.refetch()}
              aria-label="Muat ulang harga emas"
              className="w-8 h-8 rounded-full bg-sand/60 text-muted grid place-items-center"
            >
              <RefreshCw size={14} className={gold.isFetching ? "animate-spin" : ""} />
            </button>
          </div>

          {gold.data ? (
            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <div>
                <span className="block text-[10px] font-semibold uppercase text-muted">
                  Harga Jual
                </span>
                <div className="text-[18px] font-semibold text-ink">
                  <Money value={gold.data.sellPrice} />
                </div>
              </div>
              <div className="border-l border-line pl-3">
                <span className="block text-[10px] font-semibold uppercase text-muted">
                  Buyback
                </span>
                <div className="text-[18px] font-semibold text-ink">
                  {gold.data.buybackPrice ? (
                    <Money value={gold.data.buybackPrice} />
                  ) : (
                    <span className="text-[13px] text-muted">—</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-muted">
              {gold.isError ? "Belum bisa diambil. Coba muat ulang." : "Memuat…"}
            </div>
          )}

          <p className="text-[11px] text-muted">
            {gold.data &&
              `Nilai aset emas dihitung dari harga ${gold.data.buybackPrice ? "buyback" : "jual"}.`}
            {gold.data?.at &&
              ` Per ${new Date(gold.data.at).toLocaleString("id-ID", { dateStyle: "medium", ...(gold.data.at.includes("T") && { timeStyle: "short" as const }) })}.`}
            {(gold.data?.stale || (gold.isError && price)) && " Data mungkin belum terbaru."}{" "}
            Sumber:{" "}
            <a
              className="underline"
              href={gold.data?.sourceUrl ?? "https://www.hargaemas.com"}
              target="_blank"
              rel="noreferrer"
            >
              {gold.data?.sourceName ?? "hargaemas.com"}
            </a>
          </p>
        </Card>

        {fin && !isParent ? (
          <Card className="p-6 text-center text-[13px] text-muted border border-line">
            Data aset hanya bisa dilihat orang tua.
          </Card>
        ) : q.isError ? (
          <Card className="p-6 text-center text-[13px] text-muted border border-line space-y-3">
            <p>
              {isMissingTable(q.error)
                ? "Menu Aset belum aktif: database-nya belum dibuat (lihat docs/lovable-aset.md)."
                : "Data aset gagal dimuat."}
            </p>
            <Btn variant="secondary" className="!h-10" onClick={() => void q.refetch()}>
              Coba lagi
            </Btn>
          </Card>
        ) : !q.data ? (
          <p className="text-[13px] text-muted text-center py-6">Memuat…</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <Card className="p-3.5 border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase">
                  Total nilai aset
                </span>
                <span className="text-[15px] font-semibold text-ink block mt-1">
                  <Money value={total} />
                </span>
              </Card>
              <Card className="p-3.5 border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase">Usulan biaya</span>
                <span className="text-[15px] font-semibold text-terra block mt-1">
                  <Money value={proposedTotal(expenses)} />
                </span>
              </Card>
            </div>

            <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 items-start">
              <nav aria-label="Kategori aset" className="sticky top-2 flex flex-col gap-1">
                {[{ id: "semua" as const, label: "Semua" }, ...ASSET_CATEGORIES].map((c) => {
                  const { Icon, color } = CATEGORY_ICONS[c.id];
                  const count =
                    c.id === "semua"
                      ? assets.length
                      : assets.filter((a) => a.category === c.id).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setFilter(c.id)}
                      aria-pressed={filter === c.id}
                      className={`rounded-[14px] py-2 flex flex-col items-center gap-0.5 text-[10px] ${filter === c.id ? "bg-sand text-ink font-semibold" : "text-muted"}`}
                    >
                      <span className="flex items-center gap-1">
                        <Icon size={16} className={color} aria-hidden="true" />
                        <span className="text-[11px]">{count}</span>
                      </span>
                      <span className="leading-tight break-words max-w-full">{c.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="min-w-0 space-y-2.5">
                {shown.length === 0 && (
                  <Card className="p-6 text-center text-[13px] text-muted border border-line">
                    Belum ada aset di sini. Tekan Tambah untuk mencatat.
                  </Card>
                )}

                {shown.map((a) => {
                  const items = expenses.filter((e) => e.asset_id === a.id);
                  const value = assetValue(a, price);
                  const gain = Number(a.buy_value) > 0 ? value - Number(a.buy_value) : null;
                  const { Icon: CategoryIcon, color } = CATEGORY_ICONS[a.category];
                  return (
                    <Card key={a.id} className="p-3 border border-line space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="w-9 h-9 shrink-0 rounded-full bg-sand/70 grid place-items-center">
                          <CategoryIcon size={17} className={color} aria-hidden="true" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-semibold text-ink break-words">{a.name}</p>
                          <p className="text-[11px] text-muted">{label(a.category)}</p>
                        </div>
                        <button
                          onClick={() => setEditing(a)}
                          aria-label={`Ubah ${a.name}`}
                          className="w-8 h-8 shrink-0 rounded-full text-muted grid place-items-center"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() =>
                            void remove(
                              "assets",
                              a.id,
                              `Hapus aset ${a.name} beserta catatan perawatan & pajaknya?`,
                            )
                          }
                          aria-label={`Hapus ${a.name}`}
                          className="w-8 h-8 shrink-0 rounded-full text-muted grid place-items-center"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="text-[17px] font-semibold text-ink">
                        <Money value={value} />
                      </div>
                      <div className="text-[12px] text-muted space-y-0.5">
                        {a.category === "emas" && (
                          <div>
                            {Number(a.gold_grams).toLocaleString("id-ID")} gram · {a.gold_karat}K
                          </div>
                        )}
                        {gain !== null && (
                          <div className={gain >= 0 ? "text-sage" : "text-terra"}>
                            {gain >= 0 ? "Naik " : "Turun "}
                            <Money value={Math.abs(gain)} /> dari harga beli
                          </div>
                        )}
                        {a.note && <div>{a.note}</div>}
                      </div>

                      {items.length > 0 && (
                        <ul className="divide-y divide-line border-t border-line">
                          {items.map((e) => (
                            <li key={e.id} className="py-2 flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-[13px] break-words ${e.status === "selesai" ? "text-muted line-through" : "text-ink"}`}
                                >
                                  {e.item}
                                </p>
                                <p className="text-[11px] text-muted">
                                  {e.kind === "pajak" ? "Pajak" : "Perawatan"} ·{" "}
                                  <Money value={Number(e.cost)} />
                                  {e.status === "selesai"
                                    ? e.done_at && ` · selesai ${shortDate(parseDate(e.done_at))}`
                                    : e.due_date &&
                                      ` · jatuh tempo ${shortDate(parseDate(e.due_date))} ${e.due_date.slice(0, 4)}`}
                                </p>
                                {e.note && (
                                  <p className="text-[11px] text-muted break-words">{e.note}</p>
                                )}
                              </div>
                              {e.status === "usulan" && (
                                <button
                                  onClick={() => setFinishing(e)}
                                  aria-label={`Selesaikan ${e.item}`}
                                  className="w-8 h-8 shrink-0 rounded-full bg-sage/15 text-sage grid place-items-center"
                                >
                                  <Check size={15} />
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  void remove(
                                    "asset_expenses",
                                    e.id,
                                    `Hapus catatan ${e.item}? Transaksi dompet tidak ikut terhapus.`,
                                  )
                                }
                                aria-label={`Hapus ${e.item}`}
                                className="w-8 h-8 shrink-0 rounded-full bg-sand/60 text-muted grid place-items-center"
                              >
                                <Trash2 size={14} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setAdding({ asset: a, kind: "maintenance" })}
                          className="min-w-0 rounded-[16px] bg-sage/15 text-sage py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold active:scale-95 transition-transform"
                        >
                          <Wrench size={18} aria-hidden="true" />
                          Perawatan
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdding({ asset: a, kind: "pajak" })}
                          className="min-w-0 rounded-[16px] bg-terra/15 text-terra py-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold active:scale-95 transition-transform"
                        >
                          <ReceiptText size={18} aria-hidden="true" />
                          Pajak
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </Screen>

      {editing && (
        <AssetSheet
          asset={editing === "new" ? null : editing}
          goldPrice={price}
          onClose={() => setEditing(null)}
          onDone={refresh}
        />
      )}
      {adding && (
        <ExpenseSheet
          asset={adding.asset}
          initialKind={adding.kind}
          onClose={() => setAdding(null)}
          onDone={refresh}
        />
      )}
      {finishing && fin && (
        <FinishSheet
          expense={finishing}
          wallets={fin.walletBalances}
          onClose={() => setFinishing(null)}
          onDone={refresh}
        />
      )}
    </div>
  );
}

function AssetSheet({
  asset,
  goldPrice,
  onClose,
  onDone,
}: {
  asset: Asset | null;
  goldPrice: number | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [category, setCategory] = useState<AssetCategory>(asset?.category ?? "emas");
  const [name, setName] = useState(asset?.name ?? "");
  const [value, setValue] = useState(fmtAmountInput(String(Math.round(Number(asset?.value ?? 0)))));
  const [buy, setBuy] = useState(fmtAmountInput(String(Math.round(Number(asset?.buy_value ?? 0)))));
  const [buyDate, setBuyDate] = useState(asset?.buy_date ?? "");
  const [grams, setGrams] = useState(
    asset && Number(asset.gold_grams) > 0 ? String(asset.gold_grams).replace(".", ",") : "",
  );
  const [karat, setKarat] = useState(String(asset?.gold_karat ?? 24));
  const [note, setNote] = useState(asset?.note ?? "");
  const [busy, setBusy] = useState(false);
  const isGold = category === "emas";
  const g = Number(grams.replace(",", ".")) || 0;
  const estimate = goldPrice ? goldValue(g, Number(karat), goldPrice) : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Isi nama aset.");
      return;
    }
    if (isGold && g <= 0) {
      toast.error("Isi berat emas dalam gram.");
      return;
    }
    setBusy(true);
    const row = {
      category,
      name: name.trim(),
      buy_value: parseAmount(buy),
      buy_date: buyDate || null,
      note: note.trim(),
      // Emas: simpan nilai terakhir sebagai cadangan saat harga tidak bisa diambil.
      value: isGold ? (estimate ?? Number(asset?.value ?? 0)) : parseAmount(value),
      gold_grams: isGold ? g : 0,
      gold_karat: isGold ? Number(karat) : 24,
    };
    const { error } = asset
      ? await db.from("assets").update(row).eq("id", asset.id)
      : await db.from("assets").insert(row);
    setBusy(false);
    if (error) {
      fail(error);
      return;
    }
    toast.success("Aset disimpan.");
    onDone();
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title={asset ? "Ubah aset" : "Tambah aset"}>
      <form onSubmit={submit} className="space-y-1.5">
        <Field label="Jenis">
          <Select value={category} onChange={(e) => setCategory(e.target.value as AssetCategory)}>
            {ASSET_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nama aset">
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isGold ? "Emas Antam" : "Rumah Depok"}
          />
        </Field>
        {isGold ? (
          <>
            <Field label="Berat (gram)">
              <TextInput
                inputMode="decimal"
                value={grams}
                onChange={(e) => setGrams(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="0"
              />
            </Field>
            <Field label="Kadar">
              <Select value={karat} onChange={(e) => setKarat(e.target.value)}>
                {[24, 23, 22, 18, 17, 16, 9].map((k) => (
                  <option key={k} value={String(k)}>
                    {k}K
                  </option>
                ))}
              </Select>
            </Field>
            {estimate !== null && (
              <p className="px-4 text-[12px] text-muted">
                Perkiraan nilai sekarang: <Money value={estimate} />
              </p>
            )}
          </>
        ) : (
          <Field label="Nilai sekarang (Rp)">
            <TextInput
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(fmtAmountInput(e.target.value))}
              placeholder="0"
            />
          </Field>
        )}
        <Field label="Total harga beli (Rp)">
          <TextInput
            inputMode="numeric"
            value={buy}
            onChange={(e) => setBuy(fmtAmountInput(e.target.value))}
            placeholder="0"
          />
        </Field>
        <Field label="Tanggal beli">
          <TextInput
            type="date"
            className={dateClass}
            value={buyDate}
            onChange={(e) => setBuyDate(e.target.value)}
          />
        </Field>
        <Field label="Catatan (opsional)">
          <TextInput value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Btn type="submit" disabled={busy} className="w-full !h-11">
          {busy ? "Menyimpan…" : "Simpan"}
        </Btn>
      </form>
    </Sheet>
  );
}

function ExpenseSheet({
  asset,
  initialKind,
  onClose,
  onDone,
}: {
  asset: Asset;
  initialKind: ExpenseKind;
  onClose: () => void;
  onDone: () => void;
}) {
  const kind = initialKind;
  const isTax = kind === "pajak";
  const KindIcon = isTax ? ReceiptText : Wrench;
  const title = isTax ? "Pajak" : "Perawatan";
  const tone = isTax ? "bg-terra/15 text-terra" : "bg-sage/15 text-sage";
  const activeTone = isTax ? "border-terra bg-terra/10" : "border-sage bg-sage/10";
  // Item terpilih beserta perkiraan biayanya; kunci = "jenis|nama".
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState("");
  const [extra, setExtra] = useState<{ kind: ExpenseKind; item: string }[]>([]);
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const options = [
    ...PRESETS[asset.category][kind],
    ...extra.filter((x) => x.kind === kind).map((x) => x.item),
  ];
  const toggle = (key: string) =>
    setPicked((p) => {
      const next = { ...p };
      if (key in next) delete next[key];
      else next[key] = "";
      return next;
    });

  function addCustom() {
    const item = custom.trim();
    if (!item) return;
    if (!options.includes(item)) setExtra((x) => [...x, { kind, item }]);
    setPicked((p) => ({ ...p, [`${kind}|${item}`]: p[`${kind}|${item}`] ?? "" }));
    setCustom("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const rows = Object.entries(picked).map(([key, cost]) => {
      const [k, ...rest] = key.split("|");
      return {
        asset_id: asset.id,
        kind: k,
        item: rest.join("|"),
        cost: parseAmount(cost),
        due_date: due || null,
        note: note.trim(),
      };
    });
    if (!rows.length) {
      toast.error("Pilih minimal satu item.");
      return;
    }
    setBusy(true);
    const { error } = await db.from("asset_expenses").insert(rows);
    setBusy(false);
    if (error) {
      fail(error);
      return;
    }
    toast.success("Usulan biaya disimpan.");
    onDone();
    onClose();
  }

  const sum = Object.values(picked).reduce((s, v) => s + parseAmount(v), 0);

  return (
    <Sheet open onClose={onClose} title={title}>
      <form onSubmit={submit} className="space-y-2">
        <div className={`rounded-[22px] p-4 flex items-center gap-3 ${tone}`}>
          <span className="w-11 h-11 shrink-0 rounded-full bg-surface grid place-items-center">
            <KindIcon size={20} aria-hidden="true" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-ink break-words">{asset.name}</p>
            <p className="text-[11px] text-muted">{label(asset.category)}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] text-muted">Total usulan</p>
            <p className="text-[15px] font-semibold text-ink">
              <Money value={sum} />
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {options.map((item) => {
            const active = `${kind}|${item}` in picked;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(`${kind}|${item}`)}
                className={`min-w-0 rounded-[16px] border p-3 flex items-center gap-2 text-left text-[12px] font-medium text-ink ${active ? activeTone : "border-line bg-surface"}`}
              >
                <span
                  className={`w-5 h-5 shrink-0 rounded-full grid place-items-center ${active ? tone : "bg-sand/60"}`}
                >
                  {active && <Check size={12} aria-hidden="true" />}
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </button>
            );
          })}
        </div>
        {options.length === 0 && (
          <p className="text-[12px] text-muted">Tambahkan item sendiri di bawah.</p>
        )}
        <div className="flex gap-2">
          <TextInput
            aria-label="Item lain"
            className="min-w-0"
            placeholder="Item lain"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
          />
          <Btn type="button" variant="soft" className="!h-11 shrink-0" onClick={addCustom}>
            Tambah
          </Btn>
        </div>

        {Object.entries(picked).map(([key, cost]) => (
          <Field key={key} label={key.slice(key.indexOf("|") + 1)}>
            <TextInput
              inputMode="numeric"
              placeholder="Biaya (Rp)"
              value={cost}
              onChange={(e) => setPicked((p) => ({ ...p, [key]: fmtAmountInput(e.target.value) }))}
            />
          </Field>
        ))}
        <Field label="Jatuh tempo">
          <TextInput
            type="date"
            className={dateClass}
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </Field>
        <Field label="Catatan (opsional)">
          <TextInput value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Btn type="submit" disabled={busy} className="w-full !h-11">
          {busy ? "Menyimpan…" : "Simpan usulan"}
        </Btn>
      </form>
    </Sheet>
  );
}

function FinishSheet({
  expense,
  wallets,
  onClose,
  onDone,
}: {
  expense: AssetExpense;
  wallets: { id: string; name: string }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [wallet, setWallet] = useState("");
  const [date, setDate] = useState(toISODate(new Date()));
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!wallet || !date) {
      toast.error('Pilih dompet (atau "Tidak dicatat") dan tanggal.');
      return;
    }
    setBusy(true);
    const { supabase } = await import("@/integrations/supabase/client");
    const rpc = supabase.rpc.bind(supabase) as unknown as (
      fn: string,
      args: object,
    ) => PromiseLike<{ error: { message: string } | null }>;
    const { error } = await rpc("complete_asset_expense", {
      _id: expense.id,
      _wallet: wallet === "none" ? null : wallet,
      _date: date,
    });
    setBusy(false);
    if (error) {
      fail(error);
      return;
    }
    toast.success("Ditandai selesai.");
    onDone();
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title={expense.item}>
      <form onSubmit={submit} className="space-y-2">
        <p className="text-[12px] text-muted">
          Biaya <Money value={Number(expense.cost)} />
        </p>
        <Field label="Bayar dari dompet">
          <Select value={wallet} onChange={(e) => setWallet(e.target.value)}>
            <option value="">Pilih dulu</option>
            <option value="none">Tidak dicatat</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tanggal">
          <TextInput
            type="date"
            className={dateClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Btn type="submit" disabled={busy} className="w-full !h-11">
          {busy ? "Menyimpan…" : "Selesai"}
        </Btn>
      </form>
    </Sheet>
  );
}
