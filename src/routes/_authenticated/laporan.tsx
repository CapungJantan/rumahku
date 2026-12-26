import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { dayLong, parseDate, rp, rpShort, toISODate } from "@/lib/format";
import { reportQuery } from "@/lib/report.functions";
import { budgetNote, buildReport, heatLevel, monthName, shiftMonth, type CategoryRecap } from "@/lib/report";
import { makeReportFile } from "@/lib/report-export";
import { deliverTransactionFile } from "@/lib/transaction-export";
import { Btn, Card, Chip, Screen } from "@/components/app/ui";
import { Money } from "@/components/app/money";

export const Route = createFileRoute("/_authenticated/laporan")({
  head: () => ({
    meta: [
      { title: "Laporan · Rumahku" },
      { name: "description", content: "Laporan pemasukan dan pengeluaran keluarga per bulan." },
    ],
  }),
  component: LaporanPage,
});

const INCOME = "#4E6F52";
const EXPENSE = "#C65A33";
const monthArrow = "w-11 h-11 rounded-full grid place-items-center text-ink disabled:opacity-30";
// Kepekatan per tingkat; dua tingkat teratas memakai tulisan putih agar tetap terbaca.
const HEAT_ALPHA = [0, 0.14, 0.28, 0.42, 0.82, 1];
const HEAT_RGB = { expense: "179, 38, 30", income: "46, 107, 56" };
const heatColor = (kind: "expense" | "income", level: number) => (level ? `rgba(${HEAT_RGB[kind]}, ${HEAT_ALPHA[level]})` : undefined);
const compact = (n: number) => rpShort(n).replace(/Rp\s/, "");

function LaporanPage() {
  const current = toISODate(new Date()).slice(0, 7);
  const [month, setMonth] = useState(current);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [working, setWorking] = useState<"pdf" | "xlsx" | null>(null);
  const [ready, setReady] = useState<{ blob: Blob; name: string } | null>(null);
  const { data, isPending, isError, refetch } = useQuery(reportQuery(month));

  const report = useMemo(
    () => (data ? buildReport(data.transactions, data.wallets, data.categories, month) : null),
    [data, month],
  );
  // Berkas lama tidak berlaku lagi bila bulan atau datanya berubah.
  useEffect(() => setReady(null), [report]);

  const oldest = shiftMonth(current, -23);
  const changeMonth = (delta: number) => {
    setMonth((value) => shiftMonth(value, delta));
    setSelectedDay(null);
  };

  async function prepare(format: "pdf" | "xlsx") {
    if (!data || !report) return;
    setWorking(format);
    setReady(null);
    try {
      const blob = await makeReportFile(format, report, data.wallets, data.categories);
      setReady({ blob, name: `rumahku-laporan-${month}.${format}` });
    } catch {
      toast.error("Berkas laporan gagal dibuat. Coba lagi.");
    } finally {
      setWorking(null);
    }
  }

  return (
    <div className="mx-auto max-w-[440px]">
      <Screen className="space-y-3">
        <div className="sticky top-16 z-20 -mx-5 px-5 pt-2 pb-2.5 bg-bg space-y-2 border-b border-line/40">
          <div className="flex items-center gap-3">
            <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink">
              <ArrowLeft size={18} />
            </Link>
            <div className="flex-1 min-w-0">
              <h1 className="text-[18px] font-semibold text-ink leading-tight">Laporan</h1>
              <p className="text-[12px] text-muted truncate">Rekapitulasi & rincian seluruh transaksi</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-full border border-line bg-surface px-1">
          <button type="button" aria-label="Bulan sebelumnya" disabled={month <= oldest} onClick={() => changeMonth(-1)} className={monthArrow}>
            <ChevronLeft size={20} />
          </button>
          <span aria-live="polite" className="text-[15px] font-semibold text-ink">{monthName(month)}</span>
          <button type="button" aria-label="Bulan berikutnya" disabled={month >= current} onClick={() => changeMonth(1)} className={monthArrow}>
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Btn variant="secondary" className="whitespace-nowrap !px-2 !text-[13px]" disabled={!report || working !== null} onClick={() => prepare("xlsx")}>
            <Download size={16} /> {working === "xlsx" ? "Menyiapkan…" : "Ekspor Excel"}
          </Btn>
          <Btn variant="secondary" className="whitespace-nowrap !px-2 !text-[13px]" disabled={!report || working !== null} onClick={() => prepare("pdf")}>
            <Download size={16} /> {working === "pdf" ? "Menyiapkan…" : "Ekspor PDF"}
          </Btn>
        </div>
        {ready && (
          <Btn className="w-full" onClick={() => void deliverTransactionFile(ready.blob, ready.name)}>
            <Share2 size={16} /> Simpan {ready.name.endsWith("pdf") ? "PDF" : "Excel"}
          </Btn>
        )}

        {isError ? (
          <Card className="p-6 text-center space-y-3 text-[13px] text-muted">
            <p>Laporan belum bisa dimuat.</p>
            <Btn variant="soft" onClick={() => void refetch()}>Coba lagi</Btn>
          </Card>
        ) : !report ? (
          <Card className="p-6 text-center text-[13px] text-muted">
            {isPending ? "Memuat laporan…" : "Buat atau gabung keluarga dulu di Beranda."}
          </Card>
        ) : (
          <>
            <Card className="p-3.5 bg-surface border border-line">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">Tren 6 bulan</h2>
                <p className="text-[12px]">
                  <span style={{ color: INCOME }}>●</span> Masuk <span className="ml-2" style={{ color: EXPENSE }}>●</span> Keluar
                </p>
              </div>
              <div className="h-[170px] mt-2" role="img" aria-label="Grafik garis pemasukan dan pengeluaran 6 bulan">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={report.trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="#EADFD2" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickFormatter={compact} tickLine={false} axisLine={false} fontSize={11} width={42} />
                    <Tooltip formatter={(value) => rp(Number(value))} />
                    <Line dataKey="income" name="Masuk" stroke={INCOME} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
                    <Line dataKey="expense" name="Keluar" stroke={EXPENSE} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-between gap-x-3 text-[13px] mt-1">
                <span>Masuk <b style={{ color: INCOME }}><Money value={report.totalIncome} /></b></span>
                <span>Keluar <b style={{ color: EXPENSE }}><Money value={report.totalExpense} /></b></span>
              </div>
            </Card>

            <DailyTrendCard report={report} />

            <CalendarCard report={report} selected={selectedDay} onSelect={setSelectedDay} categories={data!.categories} wallets={data!.wallets} />

            <Card className="p-3.5 bg-surface border border-line space-y-2.5">
              <h2 className="text-[15px] font-semibold">Rekap per kategori</h2>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1">
                <Chip active={kind === "expense"} onClick={() => setKind("expense")}>Pengeluaran</Chip>
                <Chip active={kind === "income"} onClick={() => setKind("income")}>Pemasukan</Chip>
              </div>
              {kind === "income" ? (
                report.incomeCategories.length ? (
                  report.incomeCategories.map((c) => <CategoryRow key={c.name} item={c} color={INCOME} />)
                ) : (
                  <p className="text-[12px] text-muted">Belum ada pemasukan.</p>
                )
              ) : (
                <>
                  {report.expenseCategories.length ? (
                    report.expenseCategories.map((c) => <CategoryRow key={c.name} item={c} color={EXPENSE} compare />)
                  ) : (
                    <p className="text-[12px] text-muted">Belum ada pengeluaran.</p>
                  )}
                  <p className="text-[11px] text-muted">Anggaran yang dipakai adalah anggaran saat ini.</p>
                </>
              )}
            </Card>

            <Card className="p-3.5 bg-surface border border-line space-y-2.5">
              <h2 className="text-[15px] font-semibold">Rekap per dompet</h2>
              {report.wallets.map((w) => (
                <div key={w.id} className="rounded-2xl bg-bg p-3">
                  <p className="text-[14px] font-semibold mb-1.5 truncate">{w.name}</p>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px]">
                    {([
                      ["Masuk", w.income, INCOME],
                      ["Keluar", w.expense, EXPENSE],
                      ["Transfer masuk", w.transferIn, undefined],
                      ["Transfer keluar", w.transferOut, undefined],
                    ] as const).map(([label, value, color]) => (
                      <div key={label}>
                        <dt className="text-muted">{label}</dt>
                        <dd className="font-semibold" style={{ color }}><Money value={value} /></dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
              <p className="text-[11px] text-muted">Biaya transfer termasuk dalam kolom Keluar.</p>
            </Card>
          </>
        )}
      </Screen>
    </div>
  );
}

// Tanggal setiap hari Minggu pada bulan itu (bisa 4 atau 5).
function sundaysOf(year: number, month: number) {
  const first = 1 + ((7 - new Date(year, month - 1, 1).getDay()) % 7);
  const count = new Date(year, month, 0).getDate();
  return Array.from({ length: Math.floor((count - first) / 7) + 1 }, (_, i) => first + i * 7);
}

function WeekTick({ x, y, index = 0 }: { x?: number; y?: number; index?: number }) {
  return (
    <text x={(x ?? 0) + 3} y={(y ?? 0) + 10} fontSize={10} fill="#8A7A6D">
      Minggu {index + 1}
    </text>
  );
}

function DailyTrendCard({ report }: { report: ReturnType<typeof buildReport> }) {
  const [y = 0, m = 1] = report.month.split("-").map(Number);
  const count = new Date(y, m, 0).getDate();
  const sundays = sundaysOf(y, m);
  const today = toISODate(new Date());
  const points = Array.from({ length: count }, (_, i) => {
    const date = `${report.month}-${String(i + 1).padStart(2, "0")}`;
    const totals = report.days.get(date);
    // Hari yang belum tiba dan belum ada transaksinya dikosongkan agar tidak terbaca sebagai nol.
    const empty = !totals && date > today;
    return {
      day: i + 1,
      income: empty ? null : (totals?.income ?? 0),
      expense: empty ? null : (totals?.expense ?? 0),
    };
  });

  return (
    <Card className="p-3.5 bg-surface border border-line">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Tren harian</h2>
        <p className="text-[12px]">
          <span style={{ color: INCOME }}>●</span> Masuk{" "}
          <span className="ml-2" style={{ color: EXPENSE }}>
            ●
          </span>{" "}
          Keluar
        </p>
      </div>
      <div
        className="h-[190px] mt-3"
        role="img"
        aria-label={`Grafik pemasukan dan pengeluaran harian ${monthName(report.month)}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 40, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#EADFD2" />
            <XAxis
              dataKey="day"
              type="number"
              domain={[1, count]}
              ticks={sundays}
              interval={0}
              tickLine={false}
              axisLine={false}
              tick={<WeekTick />}
            />
            <YAxis
              tickFormatter={compact}
              tickLine={false}
              axisLine={false}
              fontSize={11}
              width={42}
              // Jarak bawah agar titik bernilai 0 tidak menempel di garis dasar.
              padding={{ bottom: 8 }}
            />
            <Tooltip
              labelFormatter={(day) => `${day} ${monthName(report.month).split(" ")[0]}`}
              formatter={(value) => rp(Number(value))}
            />
            <Line
              dataKey="income"
              name="Masuk"
              stroke={INCOME}
              strokeWidth={2.5}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="expense"
              name="Keluar"
              stroke={EXPENSE}
              strokeWidth={2.5}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function CategoryRow({ item, color, compare }: { item: CategoryRecap; color: string; compare?: boolean }) {
  const over = compare && item.budget > 0 && item.amount > item.budget;
  // Dengan anggaran, batang menunjukkan pemakaian anggaran; tanpa anggaran, porsinya.
  const width = compare && item.budget ? Math.min(100, (item.amount / item.budget) * 100) : item.pct;
  return (
    <div>
      <div className="flex justify-between gap-2 text-[13px]">
        <span className="truncate">{item.name} · {item.pct}%</span>
        <b className="shrink-0"><Money value={item.amount} /></b>
      </div>
      <div className="h-[7px] rounded-full bg-sand mt-1">
        <div className="h-full rounded-full" style={{ width: `${width}%`, background: over ? "#B3261E" : color }} />
      </div>
      {compare && (
        <div className="flex justify-between gap-2 text-[11px] text-muted mt-0.5">
          <span>{item.budget ? `Anggaran ${rp(item.budget)}` : ""}</span>
          <span className={over ? "font-semibold text-destructive" : "font-semibold"}>{budgetNote(item.amount, item.budget, rp)}</span>
        </div>
      )}
    </div>
  );
}

function CalendarCard({
  report,
  selected,
  onSelect,
  categories,
  wallets,
}: {
  report: ReturnType<typeof buildReport>;
  selected: string | null;
  onSelect: (date: string) => void;
  categories: { id: string; name: string }[];
  wallets: { id: string; name: string }[];
}) {
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const max = Math.max(0, ...Array.from(report.days.values(), (v) => v[kind]));
  const [y = 0, m = 1] = report.month.split("-").map(Number);
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Senin = kolom pertama
  const count = new Date(y, m, 0).getDate();
  const today = toISODate(new Date());
  const day = selected ?? (today.startsWith(report.month) ? today : `${report.month}-01`);
  const list = report.rows.filter((t) => t.date === day);
  const walletName = (id: string | null) => wallets.find((w) => w.id === id)?.name ?? "Dompet";
  const entry = (t: (typeof list)[number]) => ({
    id: t.id,
    title: `${t.note || categories.find((c) => c.id === t.category_id)?.name || "Transaksi"} · ${walletName(t.wallet_id)}`,
    amount: Number(t.amount),
  });
  // Rincian mengikuti pilihan kalender; biaya transfer termasuk pengeluaran agar totalnya sama.
  const group = kind === "income"
    ? { title: "Pemasukan", sign: "+" as const, color: INCOME, items: list.filter((t) => t.type === "income").map(entry) }
    : {
        title: "Pengeluaran",
        sign: "−" as const,
        color: EXPENSE,
        items: [
          ...list.filter((t) => t.type === "expense").map(entry),
          ...list.filter((t) => t.type === "transfer" && Number(t.fee) > 0).map((t) => ({ id: `fee-${t.id}`, title: `Biaya transfer · ${walletName(t.wallet_id)}`, amount: Number(t.fee) })),
        ],
      };

  return (
    <Card className="px-1.5 py-3 bg-surface border border-line">
      <h2 className="text-[15px] font-semibold px-2 pb-2">Kalender</h2>
      <div className="mx-2 mb-2.5 grid grid-cols-2 gap-1 rounded-full bg-sand p-1">
        <Chip active={kind === "expense"} onClick={() => setKind("expense")}>Pengeluaran</Chip>
        <Chip active={kind === "income"} onClick={() => setKind("income")}>Pemasukan</Chip>
      </div>
      <div className="grid grid-cols-7 text-center text-[12px] text-muted pb-1">
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const date = `${report.month}-${String(i + 1).padStart(2, "0")}`;
          const value = report.days.get(date)?.[kind] ?? 0;
          const level = heatLevel(value, max);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === day}
              aria-label={`${i + 1} ${monthName(report.month)}, ${kind === "income" ? "pemasukan" : "pengeluaran"} ${rp(value)}`}
              onClick={() => onSelect(date)}
              className={`h-[48px] min-w-0 rounded-[4px] flex flex-col items-center justify-center ${level >= 4 ? "text-white" : "text-ink"} ${date === day ? "ring-2 ring-inset ring-ink" : ""}`}
              style={{ background: heatColor(kind, level) }}
            >
              <span className="text-[13px] font-medium">{i + 1}</span>
              {value > 0 && <span className="font-num text-[9px] leading-tight font-semibold whitespace-nowrap">{compact(value)}</span>}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-1 px-2 pt-2 text-[11px] text-muted" aria-hidden="true">
        <span className="mr-0.5">Sedikit</span>
        {[1, 2, 3, 4, 5].map((level) => <span key={level} className="w-3.5 h-3.5 rounded-[2px]" style={{ background: heatColor(kind, level) }} />)}
        <span className="ml-0.5">Banyak</span>
      </div>
      <div className="mx-2 mt-2.5 pt-2.5 border-t border-line text-[13px] space-y-1.5">
        <p className="font-semibold">{dayLong(parseDate(day))}</p>
        {group.items.length === 0 ? (
          <p className="text-muted text-[12px]">Tidak ada {group.title.toLowerCase()}.</p>
        ) : (
          <section className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-3 text-[16px] font-bold" style={{ color: group.color }}>
              <h3 className="uppercase">{group.title}</h3>
              <span><Money value={group.items.reduce((sum, item) => sum + item.amount, 0)} /></span>
            </div>
            {group.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-3 text-[12px] font-light text-ink/80">
                <span className="min-w-0 truncate">{item.title}</span>
                <span className="shrink-0"><Money sign={group.sign} value={item.amount} widest={Math.max(...group.items.map((i) => i.amount))} /></span>
              </div>
            ))}
          </section>
        )}
      </div>
    </Card>
  );
}
