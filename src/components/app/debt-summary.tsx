import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { SectionTitle } from "@/components/app/ui";
import { debtRemaining, debtTotals, type Debt } from "@/lib/debts";
import { parseDate, rp, rpShort, shortDate, toISODate } from "@/lib/format";

type Direction = "hutang" | "piutang";

/** Angka penuh tanpa spasi, mis. Rp15.500.000. */
const full = (n: number) => rp(n).replace("\u00a0", "");

/** Angka ringkas, mis. Rp9,5 jt atau Rp500 rb. */
const short = (n: number) =>
  rpShort(n)
    .replace("\u00a0", "")
    .replace(/(jt|rb|M)$/, " $1");

const card = "rounded-2xl border border-line bg-surface p-3";

/** Total hutang dan piutang, pengingat bayar (lewat tempo dan 7 hari), dan rincian saat total disentuh. */
export function DebtPanel({ list }: { list: Debt[] }) {
  const [open, setOpen] = useState<Direction | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const today = toISODate(new Date());

  // Rincian melayang ditutup saat menyentuh di luar kotak atau menekan Escape.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const limitDate = parseDate(today);
  limitDate.setDate(limitDate.getDate() + 7);
  const limit = toISODate(limitDate);
  const totals = debtTotals(list);

  const reminders = list
    .filter((d) => d.direction !== "piutang" && debtRemaining(d) > 0)
    .flatMap((d) => {
      const due = d.due_date;
      if (!due || due > limit) return [];
      return [
        { d, due, amount: Math.min(Number(d.installment) || debtRemaining(d), debtRemaining(d)) },
      ];
    })
    .sort((a, b) => a.due.localeCompare(b.due));

  const rows = list.filter((d) => open && (d.direction === "piutang") === (open === "piutang"));

  return (
    <div className="space-y-2">
      <SectionTitle action="Kelola" to="/utang">
        Hutang & piutang
      </SectionTitle>

      <div ref={root} className="relative">
        <div className="grid grid-cols-2 divide-x divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {(["hutang", "piutang"] as const).map((side) => (
            <button
              key={side}
              type="button"
              aria-expanded={open === side}
              onClick={() => setOpen(open === side ? null : side)}
              className={`min-w-0 p-3 text-left ${open === side ? "bg-sand" : ""}`}
            >
              <span className="block text-[12px] text-muted">Total {side}</span>
              <span
                className={`block font-num text-[16px] font-bold ${side === "piutang" ? "text-sage" : "text-terra"}`}
              >
                {full(totals[side])}
              </span>
            </button>
          ))}
        </div>

        {open && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-[60vh] divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-surface px-4 py-2 shadow-float">
            {open && rows.length === 0 && (
              <p className="py-2 text-center text-[13px] text-muted">Belum ada catatan {open}.</p>
            )}
            {rows.map((d) => {
              const total = Number(d.total);
              const pct = total > 0 ? Math.round((Number(d.paid) / total) * 100) : 0;
              const due = d.due_date;
              return (
                <Link key={d.id} to="/utang" className="block space-y-2 py-2">
                  <span className="flex justify-between gap-2 text-[13px] font-bold">
                    <span className="min-w-0 break-words">{d.party}</span>
                    <span className="shrink-0">{short(debtRemaining(d))}</span>
                  </span>
                  <span
                    className="block h-1.5 overflow-hidden rounded-full bg-line"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span
                      className={`block h-full ${open === "piutang" ? "bg-sage" : "bg-terra"}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </span>
                  <span className="flex justify-between gap-2 text-[12px]">
                    <span>
                      {pct}% lunas dari {short(total)}
                    </span>
                    {due && <span className="shrink-0">tempo {shortDate(parseDate(due))}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <section className={`${card} space-y-2`}>
        <h3 className="text-[13px] font-bold">Bayar hutang 7 hari mendatang</h3>
        {reminders.length === 0 ? (
          <p className="text-[12px] text-muted">Tidak ada pembayaran yang jatuh tempo.</p>
        ) : (
          <ul className="space-y-2">
            {reminders.map(({ d, due, amount }) => (
              <li key={d.id} className="flex items-center gap-2 text-[13px]">
                <span className="w-12 shrink-0 rounded-lg border border-terra py-1 text-center text-[11px]">
                  {shortDate(parseDate(due))}
                </span>
                <span className="min-w-0 flex-1 break-words">
                  {d.party}
                  {due < today && (
                    <span className="block text-[11px] font-bold text-destructive">
                      Lewat jatuh tempo
                    </span>
                  )}
                </span>
                <span className="shrink-0">{short(amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
