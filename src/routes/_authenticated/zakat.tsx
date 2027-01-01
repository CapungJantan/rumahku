import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Gem,
  Soup,
  Sprout,
  Store,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { goldPriceQuery } from "@/lib/assets";
import { debtsQuery, debtRemaining, debtTotals } from "@/lib/debts";
import { fmtAmountInput, parseAmount, parseDate, rp, shortDate, toISODate } from "@/lib/format";
import { appQueryPolicy } from "@/lib/performance";
import { cashTotal, walletHint } from "@/lib/wallet";
import * as z from "@/lib/zakat";
import { Btn, Card, Field, ProgressBar, Screen, Select, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/zakat")({
  head: () => ({ meta: [{ title: "Zakat & Sedekah · Ruma" }] }),
  component: ZakatPage,
});

/** Penanda catatan transaksi, supaya riwayat memakai tabel transaksi yang sudah ada. */
const PREFIX = "ZIS · ";
const SETTINGS_KEY = "rumahku:zakat";
const JENIS = [
  "Zakat fitrah",
  "Zakat penghasilan",
  "Zakat maal",
  "Zakat dagang",
  "Zakat pertanian",
  "Fidyah",
  "Infak",
  "Sedekah",
  "Wakaf",
];

const num = (s: string) => parseAmount(s);

const MENU = [
  { id: "fitrah", nama: "Fitrah", ket: "Per jiwa, sebelum salat Idulfitri", Icon: User },
  { id: "fidyah", nama: "Fidyah", ket: "Pengganti puasa", Icon: Soup },
  { id: "gaji", nama: "Penghasilan", ket: "2,5% jika mencapai nisab", Icon: Briefcase },
  { id: "maal", nama: "Maal", ket: "Tabungan, emas, investasi", Icon: Gem },
  { id: "dagang", nama: "Dagang", ket: "Modal, kas, dan piutang", Icon: Store },
  { id: "tani", nama: "Pertanian", ket: "Dibayar saat panen", Icon: Sprout },
];

/** Daftar menu. Saat `ciut`, tinggal ikon; tinggi baris tetap supaya ikon tidak bergeser. */
function Menu({ aktif, onPick }: { aktif: string | null; onPick: (id: string) => void }) {
  const ciut = aktif !== null;
  return (
    <nav
      aria-label="Kalkulator zakat"
      className={`shrink-0 space-y-2 overflow-hidden transition-[width] duration-300 motion-reduce:transition-none ${ciut ? "w-16" : "w-full"}`}
    >
      {MENU.map(({ id, nama, ket, Icon }) => (
        <button
          key={id}
          type="button"
          aria-label={nama}
          aria-expanded={aktif === id}
          onClick={() => onPick(id)}
          className="flex h-[68px] w-full items-center gap-3 rounded-[20px] border border-line bg-surface px-[9px] text-left"
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${aktif === id ? "bg-terra text-white" : "bg-sand"}`}
          >
            <Icon size={20} />
          </span>
          {!ciut && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">{nama}</span>
                <span className="block truncate text-[12px] text-muted">{ket}</span>
              </span>
              <ChevronRight size={16} className="text-muted" />
            </>
          )}
        </button>
      ))}
    </nav>
  );
}

function Panel({
  title,
  sub,
  open,
  onToggle,
  children,
}: {
  title: string;
  sub: string;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  if (!open) return null;
  return (
    <section className="space-y-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold">{title}</h2>
          <p className="text-[12px] text-muted">{sub}</p>
        </div>
        <button
          type="button"
          aria-label="Tutup"
          onClick={onToggle}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface"
        >
          <X size={16} />
        </button>
      </div>
      {children}
    </section>
  );
}

function useSettings() {
  const [settings, setSettings] = useState<z.ZakatSettings>(z.ZAKAT_DEFAULTS);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) setSettings({ ...z.ZAKAT_DEFAULTS, ...JSON.parse(saved) });
    } catch {
      // Penyimpanan tidak tersedia: pakai angka bawaan.
    }
  }, []);
  function update(patch: Partial<z.ZakatSettings>) {
    setSettings((cur) => {
      const next = { ...cur, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // Tetap berlaku selama halaman terbuka.
      }
      return next;
    });
  }
  return [settings, update] as const;
}

function Amount({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <TextInput
        inputMode="numeric"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(fmtAmountInput(e.target.value))}
      />
    </Field>
  );
}

function Section({
  title,
  sub,
  open,
  onToggle,
  children,
}: {
  title: string;
  sub: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Card className="border border-line bg-surface p-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 p-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">{title}</span>
          <span className="block text-[12px] text-muted">{sub}</span>
        </span>
        <ChevronDown size={16} className={open ? "rotate-180" : ""} />
      </button>
      {open && <div className="space-y-2 border-t border-line p-4">{children}</div>}
    </Card>
  );
}

function Result({ amount, note, onPay }: { amount: number; note: string; onPay: () => void }) {
  return (
    <div className="space-y-2 rounded-2xl bg-sand p-4" aria-live="polite">
      <p className="text-[12px] text-muted">{note}</p>
      <p className="font-num text-[22px] font-semibold text-terra">{rp(amount)}</p>
      {amount > 0 && (
        <Btn type="button" className="w-full" onClick={onPay}>
          Bayar
        </Btn>
      )}
    </div>
  );
}

function ZakatPage() {
  const qc = useQueryClient();
  const { data: fin } = useQuery(financeQuery());
  const { data: debts = [] } = useQuery(debtsQuery());
  const [settings, setSettings] = useSettings();
  const { data: gold } = useQuery(goldPriceQuery());

  useEffect(() => {
    const buyback = gold?.buybackPrice;
    if (buyback && buyback > 0) {
      setSettings({ hargaEmas: buyback });
    }
  }, [gold?.buybackPrice]);

  const familyId = fin?.me.family_id;
  const isParent = fin?.me.role === "parent";

  const { data: history = [] } = useQuery({
    ...appQueryPolicy,
    queryKey: ["keuangan", "zakat", familyId, fin?.me.id, isParent],
    enabled: !!familyId,
    queryFn: async () => {
      let q = supabase
        .from("transactions")
        .select("*")
        .eq("family_id", familyId ?? "")
        .eq("type", "expense")
        .ilike("note", `${PREFIX}%`);
      // Anak hanya melihat catatannya sendiri.
      if (!isParent) q = q.eq("member_id", fin?.me.id ?? "");
      const { data, error } = await q.order("date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const [open, setOpen] = useState<string | null>(null);
  const [showPay, setShowPay] = useState(false);
  const [detail, setDetail] = useState(false);
  const [acuan, setAcuan] = useState(false);
  const toggle = (id: string) => {
    setShowPay(false);
    setOpen((cur) => (cur === id ? null : id));
  };

  // Isian kalkulator. String kosong berarti pakai angka dari data keluarga.
  const [jiwa, setJiwa] = useState("");
  const [gaji, setGaji] = useState<string | null>(null);
  const [tabungan, setTabungan] = useState<string | null>(null);
  const [emas, setEmas] = useState("");
  const [investasi, setInvestasi] = useState("");
  const [piutang, setPiutang] = useState<string | null>(null);
  const [utang, setUtang] = useState<string | null>(null);
  const [haul, setHaul] = useState(false);
  const [modal, setModal] = useState("");
  const [kasDagang, setKasDagang] = useState("");
  const [piutangDagang, setPiutangDagang] = useState("");
  const [utangDagang, setUtangDagang] = useState("");
  const [haulDagang, setHaulDagang] = useState(false);
  const [panen, setPanen] = useState("");
  const [hargaPanen, setHargaPanen] = useState("");
  const [berbiaya, setBerbiaya] = useState(true);
  const [hari, setHari] = useState("");

  // Form bayar dan catat
  const [jenis, setJenis] = useState("Sedekah");
  const [nominal, setNominal] = useState("");
  const [penerima, setPenerima] = useState("");
  const [wallet, setWallet] = useState("");
  const [date, setDate] = useState(toISODate(new Date()));
  const [busy, setBusy] = useState(false);

  const fmt = (n: number) => fmtAmountInput(String(Math.max(0, Math.round(n))));
  const autoGaji = fmt(fin?.incomeMonth ?? 0);
  const autoTabungan = fmt(fin ? cashTotal(fin.walletBalances) : 0);
  const autoPiutang = fmt(debtTotals(debts).piutang);
  // Utang jatuh tempo: satu cicilan, atau seluruh sisa jika tanpa cicilan.
  const autoUtang = fmt(
    debts
      .filter((d) => d.direction !== "piutang")
      .reduce(
        (sum, d) => sum + Math.min(Number(d.installment) || debtRemaining(d), debtRemaining(d)),
        0,
      ),
  );

  const jumlahJiwa = jiwa ? num(jiwa) : (fin?.members.filter((m) => !m.is_pet).length ?? 0);
  const fitrah = z.zakatFitrah(jumlahJiwa, settings.fitrah);
  const penghasilan = z.zakatPenghasilan(num(gaji ?? autoGaji), settings.nisabPenghasilan);
  const hartaEmas = (Number(emas.replace(",", ".")) || 0) * settings.hargaEmas;
  const maal = z.zakatMaal(
    num(tabungan ?? autoTabungan) + hartaEmas + num(investasi) + num(piutang ?? autoPiutang),
    num(utang ?? autoUtang),
    settings.hargaEmas,
    haul,
  );
  const dagang = z.zakatMaal(
    num(modal) + num(kasDagang) + num(piutangDagang),
    num(utangDagang),
    settings.hargaEmas,
    haulDagang,
  );
  const tani = z.zakatPertanian(num(panen), num(hargaPanen), berbiaya);
  const bayarFidyah = z.fidyah(num(hari), settings.fidyah);

  const year = String(new Date().getFullYear());
  const month = toISODate(new Date()).slice(0, 7);
  const thisYear = history.filter((t) => t.date.startsWith(year));
  const sum = (rows: typeof history) => rows.reduce((s, t) => s + Number(t.amount), 0);
  const totalZakat = sum(thisYear.filter((t) => t.note.startsWith(`${PREFIX}Zakat`)));
  const sedekahBulan = sum(
    history.filter((t) => t.date.startsWith(month) && /^ZIS · (Infak|Sedekah|Wakaf)/.test(t.note)),
  );

  function pay(kind: string, amount: number) {
    setJenis(kind);
    setNominal(fmt(amount));
    setPenerima("");
    setDate(toISODate(new Date()));
    setDetail(false);
    setShowPay(true);
    // "nearest": tidak menggulir kalau form sudah terlihat.
    requestAnimationFrame(() =>
      document.getElementById("bayar")?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!fin) return;
    const amount = num(nominal);
    if (amount <= 0 || !wallet) {
      toast.error("Isi nominal dan pilih dompet.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("transactions").insert({
      family_id: fin.me.family_id,
      member_id: fin.me.id,
      wallet_id: wallet,
      type: "expense",
      amount,
      date,
      note: `${PREFIX}${jenis} · ${penerima.trim() || "Hamba Allah"}`,
    });
    setBusy(false);
    if (error) {
      toast.error("Gagal mencatat. Coba lagi.");
      return;
    }
    toast.success("Tercatat. Semoga berkah.");
    setShowPay(false);
    setNominal("");
    setPenerima("");
    void qc.invalidateQueries({ queryKey: ["keuangan"] });
    void qc.invalidateQueries({ queryKey: ["beranda"] });
  }

  function exportCsv() {
    // Awalan petik mencegah teks dibaca sebagai rumus oleh aplikasi spreadsheet.
    const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const lines = [["Tanggal", "Jenis", "Penerima", "Nominal"].join(",")];
    for (const t of thisYear) {
      const [, kind = "", ...rest] = t.note.split(" · ");
      lines.push([t.date, cell(kind), cell(rest.join(" · ")), String(t.amount)].join(","));
    }
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `zakat-sedekah-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const nisabNote = (r: ReturnType<typeof z.zakatMaal>, h: boolean) =>
    !settings.hargaEmas
      ? "Isi harga emas per gram di Pengaturan acuan."
      : !r.capaiNisab
        ? `Harta bersih ${rp(r.bersih)}, di bawah nisab ${rp(r.nisab)}. Belum wajib.`
        : !h
          ? `Sudah mencapai nisab ${rp(r.nisab)}. Wajib setelah haul 1 tahun.`
          : `Harta bersih ${rp(r.bersih)} × 2,5%`;

  const check = (label: string, value: boolean, set: (v: boolean) => void) => (
    <label className="flex min-h-10 items-center gap-2 text-[13px]">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
        className="h-4 w-4 accent-[var(--terra)]"
      />
      {label}
    </label>
  );

  return (
    <div className="mx-auto">
      <Screen className="space-y-2 pt-4">
        <div className="flex items-center gap-2">
          <Link
            to="/keuangan"
            aria-label="Kembali"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface"
          >
            <ArrowLeft size={18} />
          </Link>
          <h1 className="text-[18px] font-semibold">Zakat & Sedekah</h1>
        </div>

        <Card className="space-y-2 border border-line bg-surface p-4">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-[12px] text-muted">Zakat {year}</p>
              <p className="font-num text-[16px] font-bold text-terra">{rp(totalZakat)}</p>
            </div>
            <div>
              <p className="text-[12px] text-muted">Semua {year}</p>
              <p className="font-num text-[16px] font-bold">{rp(sum(thisYear))}</p>
            </div>
          </div>
          {settings.targetSedekah > 0 && (
            <div className="space-y-2">
              <p className="text-[12px] text-muted">
                Sedekah bulan ini {rp(sedekahBulan)} dari {rp(settings.targetSedekah)}
              </p>
              <ProgressBar pct={(sedekahBulan / settings.targetSedekah) * 100} tone="sage" />
            </div>
          )}
        </Card>

        <div className="flex items-start gap-3">
          <Menu aktif={open} onPick={toggle} />
          {open && (
            <div className="min-w-0 flex-1 space-y-2">
              <div className={showPay ? "hidden" : "space-y-2"}>
                <Panel
                  title="Zakat fitrah"
                  sub="Per jiwa, dibayar sebelum salat Idulfitri"
                  open={open === "fitrah"}
                  onToggle={() => toggle("fitrah")}
                >
                  <Field label="Jumlah jiwa">
                    <TextInput
                      inputMode="numeric"
                      placeholder={String(jumlahJiwa)}
                      value={jiwa}
                      onChange={(e) => setJiwa(e.target.value)}
                    />
                  </Field>
                  <Result
                    amount={fitrah}
                    note={`${jumlahJiwa} jiwa × ${rp(settings.fitrah)}`}
                    onPay={() => pay("Zakat fitrah", fitrah)}
                  />
                </Panel>

                <Panel
                  title="Zakat penghasilan"
                  sub="2,5% jika mencapai nisab bulanan"
                  open={open === "gaji"}
                  onToggle={() => toggle("gaji")}
                >
                  <Amount
                    label="Penghasilan bulan ini"
                    value={gaji ?? autoGaji}
                    onChange={setGaji}
                  />
                  <Result
                    amount={penghasilan.zakat}
                    note={
                      penghasilan.wajib
                        ? "Penghasilan × 2,5%"
                        : `Di bawah nisab ${rp(settings.nisabPenghasilan)}. Belum wajib.`
                    }
                    onPay={() => pay("Zakat penghasilan", penghasilan.zakat)}
                  />
                </Panel>

                <Panel
                  title="Zakat maal"
                  sub="Tabungan, emas, investasi. Nisab 85 gram emas"
                  open={open === "maal"}
                  onToggle={() => toggle("maal")}
                >
                  <Amount
                    label="Tabungan dan kas"
                    value={tabungan ?? autoTabungan}
                    onChange={setTabungan}
                  />
                  <Field label="Emas (gram)">
                    <TextInput
                      inputMode="decimal"
                      placeholder="0"
                      value={emas}
                      onChange={(e) => setEmas(e.target.value)}
                    />
                  </Field>
                  <Amount label="Investasi, saham" value={investasi} onChange={setInvestasi} />
                  <Amount
                    label="Piutang lancar"
                    value={piutang ?? autoPiutang}
                    onChange={setPiutang}
                  />
                  <Amount
                    label="Utang jatuh tempo"
                    value={utang ?? autoUtang}
                    onChange={setUtang}
                  />
                  {check("Harta sudah dimiliki 1 tahun (haul)", haul, setHaul)}
                  <Result
                    amount={maal.zakat}
                    note={nisabNote(maal, haul)}
                    onPay={() => pay("Zakat maal", maal.zakat)}
                  />
                </Panel>

                <Panel
                  title="Zakat dagang"
                  sub="Modal, kas, dan piutang usaha"
                  open={open === "dagang"}
                  onToggle={() => toggle("dagang")}
                >
                  <Amount label="Nilai stok barang" value={modal} onChange={setModal} />
                  <Amount label="Kas usaha" value={kasDagang} onChange={setKasDagang} />
                  <Amount
                    label="Piutang lancar"
                    value={piutangDagang}
                    onChange={setPiutangDagang}
                  />
                  <Amount label="Utang jatuh tempo" value={utangDagang} onChange={setUtangDagang} />
                  {check("Usaha sudah berjalan 1 tahun (haul)", haulDagang, setHaulDagang)}
                  <Result
                    amount={dagang.zakat}
                    note={nisabNote(dagang, haulDagang)}
                    onPay={() => pay("Zakat dagang", dagang.zakat)}
                  />
                </Panel>

                <Panel
                  title="Zakat pertanian"
                  sub={`Nisab ${z.NISAB_GABAH_KG} kg gabah, dibayar saat panen`}
                  open={open === "tani"}
                  onToggle={() => toggle("tani")}
                >
                  <Amount label="Hasil panen (kg)" value={panen} onChange={setPanen} />
                  <Amount label="Harga per kg" value={hargaPanen} onChange={setHargaPanen} />
                  {check("Pengairan berbiaya (5%, jika tidak 10%)", berbiaya, setBerbiaya)}
                  <Result
                    amount={tani.zakat}
                    note={
                      tani.wajib
                        ? `Nilai panen × ${berbiaya ? 5 : 10}%`
                        : "Panen di bawah nisab. Belum wajib."
                    }
                    onPay={() => pay("Zakat pertanian", tani.zakat)}
                  />
                </Panel>

                <Panel
                  title="Fidyah"
                  sub="Pengganti puasa bagi yang berhalangan tetap"
                  open={open === "fidyah"}
                  onToggle={() => toggle("fidyah")}
                >
                  <Field label="Jumlah hari">
                    <TextInput
                      inputMode="numeric"
                      placeholder="0"
                      value={hari}
                      onChange={(e) => setHari(e.target.value)}
                    />
                  </Field>
                  <Result
                    amount={bayarFidyah}
                    note={`${num(hari)} hari × ${rp(settings.fidyah)}`}
                    onPay={() => pay("Fidyah", bayarFidyah)}
                  />
                </Panel>
              </div>
              {showPay && (
                <div id="bayar" className="scroll-my-24 space-y-2">
                  <div className="flex items-center gap-2 rounded-[20px] bg-sand p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] text-muted">{jenis}</p>
                      <p className="font-num text-[20px] font-semibold text-terra">
                        {rp(num(nominal))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPay(false)}
                      className="min-h-10 px-2 text-[12px] font-semibold text-terra"
                    >
                      Ubah
                    </button>
                  </div>
                  <form onSubmit={submit} className="space-y-2">
                    {!showPay && (
                      <>
                        <Field label="Jenis">
                          <Select value={jenis} onChange={(e) => setJenis(e.target.value)}>
                            {JENIS.map((j) => (
                              <option key={j} value={j}>
                                {j}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <Amount label="Nominal (Rp)" value={nominal} onChange={setNominal} />
                      </>
                    )}
                    <div role="group" aria-label="Dari dompet" className="space-y-2">
                      <p className="text-[12px] text-muted">Dari dompet</p>
                      <div className="flex flex-wrap gap-2">
                        {fin?.walletBalances.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            aria-pressed={wallet === w.id}
                            onClick={() => setWallet(w.id)}
                            className={`min-h-11 max-w-full rounded-2xl border px-3 py-2 text-left ${wallet === w.id ? "border-terra bg-terra text-white" : "border-line bg-surface"}`}
                          >
                            <span className="block break-words text-[13px] font-semibold">
                              {w.name}
                            </span>
                            <span className="block text-[11px] opacity-75">{walletHint(w)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {detail && (
                      <>
                        <Field label="Penerima">
                          <TextInput
                            placeholder="Kosong: Hamba Allah"
                            value={penerima}
                            onChange={(e) => setPenerima(e.target.value)}
                          />
                        </Field>
                        <Field label="Tanggal">
                          <TextInput
                            type="date"
                            required
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                          />
                        </Field>
                      </>
                    )}
                    <Btn type="submit" disabled={busy || !wallet} className="w-full">
                      {busy ? "Menyimpan…" : "Simpan"}
                    </Btn>
                    {!detail && (
                      <button
                        type="button"
                        onClick={() => setDetail(true)}
                        className="min-h-10 w-full text-[12px] font-semibold text-terra"
                      >
                        Ubah penerima / tanggal
                      </button>
                    )}
                  </form>
                </div>
              )}
            </div>
          )}
        </div>

        <Section
          title="Pengaturan acuan"
          sub="Disimpan di perangkat ini"
          open={acuan}
          onToggle={() => setAcuan((v) => !v)}
        >
          {(
            [
              ["hargaEmas", "Harga emas per gram"],
              ["nisabPenghasilan", "Nisab penghasilan"],
              ["fitrah", "Tarif fitrah"],
              ["fidyah", "Tarif fidyah"],
              ["targetSedekah", "Target sedekah bulanan"],
            ] as const
          ).map(([key, label]) => (
            <Amount
              key={key}
              label={label}
              value={settings[key] ? fmt(settings[key]) : ""}
              onChange={(v) => setSettings({ [key]: num(v) })}
            />
          ))}
          <p className="text-[12px] text-muted">
            {gold?.buybackPrice
              ? `Harga emas otomatis mengikuti harga buyback Antam dari laman Aset (${rp(gold.buybackPrice)}/gr). `
              : "Harga emas otomatis diisi dari harga buyback laman Aset saat tersedia. "}
            Angka bawaan lain mengikuti BAZNAS 2026. Perbarui jika ada ketetapan baru. Untuk
            kepastian hukum, tanyakan BAZNAS atau ustaz.
          </p>
        </Section>

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-[13px] font-bold">Riwayat {year}</h2>
          {thisYear.length > 0 && (
            <button
              type="button"
              onClick={exportCsv}
              className="flex min-h-10 items-center gap-2 text-[12px] font-semibold text-terra"
            >
              <Download size={16} />
              Unduh CSV
            </button>
          )}
        </div>
        <Card className="divide-y divide-line border border-line bg-surface p-0">
          {thisYear.length === 0 && (
            <p className="p-4 text-center text-[13px] text-muted">Belum ada catatan.</p>
          )}
          {thisYear.map((t) => (
            <div key={t.id} className="flex justify-between gap-2 px-4 py-2 text-[13px]">
              <span className="min-w-0">
                <span className="block break-words">{t.note.slice(PREFIX.length)}</span>
                <span className="block text-[11px] text-muted">{shortDate(parseDate(t.date))}</span>
              </span>
              <span className="shrink-0 font-semibold">{rp(Number(t.amount))}</span>
            </div>
          ))}
        </Card>
        <p className="text-[11px] text-muted">
          Pengurang pajak hanya untuk zakat lewat BAZNAS atau LAZ resmi dengan bukti setor. Ubah
          atau hapus catatan di menu Transaksi.
        </p>
      </Screen>
    </div>
  );
}
