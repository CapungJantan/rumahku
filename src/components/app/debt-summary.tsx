import { useState } from "react";
import { Sheet } from "@/components/app/ui";
import { debtRemaining, debtTotals, nextDue, type Debt } from "@/lib/debts";
import { parseDate, rp, rpShort, shortDate, toISODate } from "@/lib/format";

const BULAN_PANJANG = (iso: string) => parseDate(iso).toLocaleDateString("id-ID", { month: "long" });

/** Angka penuh tanpa spasi, mis. Rp15.500.000. */
export const full = (n: number) => rp(n).replace("\u00a0", "");

/** Angka ringkas, mis. Rp9,5 jt atau Rp500 rb. */
export const short = (n: number) => rpShort(n).replace("\u00a0", "").replace(/(jt|rb|M)$/, " $1");

export function Bar({ pct, big, tone = "terra" }: { pct: number; big?: boolean; tone?: "terra" | "sage" }) {
  return (
    <div className={`overflow-hidden rounded-full bg-line ${big ? "h-2.5" : "h-1.5"}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full ${tone === "sage" ? "bg-sage" : "bg-terra"}`} style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}

export const percent = (paid: number, total: number) => (total > 0 ? Math.round((paid / total) * 100) : 0);
export const card = "rounded-2xl border border-line bg-surface p-3";

/** Total sisa hutang atau piutang (ketuk untuk rincian) dan jadwal bulan ini. */
export function DebtSummary({ list, direction = "hutang" }: { list: Debt[]; direction?: "hutang" | "piutang" }) {
  const isP = direction === "piutang";
  const tone = isP ? "sage" : "terra";
  const [detail, setDetail] = useState(false);
  const today = toISODate(new Date());
  const rows = list.filter((d) => (d.direction === "piutang") === isP);
  const sisa = debtTotals(list)[direction];
  const pokok = rows.reduce((t, d) => t + Number(d.total), 0);
  const terbayar = pokok - sisa;

  const jadwal = rows
    .filter((d) => debtRemaining(d) > 0)
    .flatMap((d) => {
      const due = nextDue(d, today);
      if (!due || due.slice(0, 7) > today.slice(0, 7)) return [];
      return [{ d, due, amount: Math.min(Number(d.installment) || debtRemaining(d), debtRemaining(d)) }];
    })
    .sort((a, b) => a.due.localeCompare(b.due));

  return (
    <>
            {rows.length > 0 && (
              <button type="button" aria-haspopup="dialog" onClick={() => setDetail(true)} className={`${card} block w-full space-y-2 text-left`}>
                <span className="block text-[12px] text-muted">Total sisa {direction}</span>
                <span className="block font-num text-[32px] font-extrabold leading-tight">{full(sisa)}</span>
                <span className="block"><Bar big tone={tone} pct={percent(terbayar, pokok)} /></span>
                <span className="flex justify-between gap-2 text-[12px]">
                  <span>{isP ? "Diterima" : "Terbayar"} {short(terbayar)} ({percent(terbayar, pokok)}%)</span>
                  <span className="shrink-0">Pokok {short(pokok)}</span>
                </span>
              </button>
            )}

            {jadwal.length > 0 && (
              <section className={`${card} space-y-2`}>
                <h2 className="text-[13px] font-bold">Jadwal {isP ? "tagih" : "bayar"} {BULAN_PANJANG(today)}</h2>
                <ul className="space-y-2">
                  {jadwal.map(({ d, due, amount }) => (
                    <li key={d.id} className="flex items-center gap-2 text-[13px]">
                      <span className={`w-11 shrink-0 rounded-lg border py-1 text-center text-[11px] ${isP ? "border-sage" : "border-terra"}`}>{shortDate(parseDate(due))}</span>
                      <span className="min-w-0 flex-1 break-words">{d.party}</span>
                      <span className="shrink-0">{short(amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

      <Sheet open={detail} onClose={() => setDetail(false)} title={`Rincian ${direction}`}>
        <ul className="divide-y divide-line text-[13px]">
          {rows.map((d) => (
            <li key={d.id} className="space-y-1 py-2">
              <div className="flex justify-between gap-2 font-bold"><span className="min-w-0 break-words">{d.party}</span><span className="shrink-0">{full(debtRemaining(d))}</span></div>
              <div className="flex justify-between gap-2 text-muted"><span>Pokok</span><span>{full(Number(d.total))}</span></div>
              <div className="flex justify-between gap-2 text-muted"><span>{isP ? "Diterima" : "Terbayar"}</span><span>{full(Number(d.paid))}</span></div>
              {Number(d.installment) > 0 && <div className="flex justify-between gap-2 text-muted"><span>Cicilan per bulan</span><span>{full(Number(d.installment))}</span></div>}
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-ink pt-2 text-[16px] font-bold"><span>Total sisa</span><span>{full(sisa)}</span></div>
      </Sheet>
    </>
  );
}
