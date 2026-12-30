import { useEffect, useRef, useState } from "react";
import { dailyAllowance, type AllowanceInput } from "@/lib/daily-allowance";
import { toISODate } from "@/lib/format";
import { Card, Eyebrow } from "@/components/app/ui";
import { Money } from "@/components/app/money";

const COLORS = [
  "#C65A33",
  "#6F8F72",
  "#D99A3D",
  "#244B7A",
  "#7D3C98",
  "#D85A8A",
  "#16A085",
  "#5D4037",
];

export function DailyAllowanceCard({ categories }: { categories: AllowanceInput[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { items, quota, left, daysLeft } = dailyAllowance(categories, toISODate(new Date()));

  // Rincian melayang ditutup saat menyentuh di luar kartu atau menekan Escape.
  useEffect(() => {
    if (!openId) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpenId(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [openId]);

  if (!items.length) return null;

  const colorOf = (index: number) => COLORS[index % COLORS.length];
  const total = Math.max(
    1,
    items.reduce((sum, i) => sum + Math.max(i.quota, i.left, 0), 0),
  );
  const openIndex = items.findIndex((i) => i.id === openId);
  const open = items[openIndex];
  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));

  return (
    <div ref={root} className="relative">
      <Card className="bg-surface border border-line p-4 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <Eyebrow>JATAH AMAN HARI INI</Eyebrow>
          <span className="text-[11px] text-muted">{daysLeft} hari lagi</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={`text-[22px] font-display font-semibold ${left < 0 ? "text-destructive" : "text-ink"}`}
          >
            {left < 0 && "Lewat "}
            <Money value={Math.abs(left)} />
          </span>
          <span className="text-[11px] text-muted">
            dari <Money value={quota} />
          </span>
        </div>

        <div className="flex h-3 overflow-hidden rounded-full bg-sand" aria-hidden="true">
          {items.map((item, index) => (
            <span
              key={item.id}
              onClick={() => toggle(item.id)}
              style={{
                width: `${(Math.max(0, item.left) / total) * 100}%`,
                background: colorOf(index),
              }}
            />
          ))}
        </div>

        <div className="flex flex-wrap gap-x-3">
          {items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-expanded={item.id === openId}
              onClick={() => toggle(item.id)}
              className="flex items-center gap-1.5 py-1.5 text-[12px] text-ink"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorOf(index) }} />
              <span className={item.id === openId ? "font-semibold" : ""}>{item.name}</span>
            </button>
          ))}
        </div>
      </Card>

      {open && (
        <div
          role="status"
          className="absolute left-4 top-full z-30 -mt-1 w-56 rounded-2xl border border-line bg-surface p-3 shadow-float text-[12px]"
        >
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorOf(openIndex) }} />
            {open.name}
          </p>
          <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt className="text-muted">{open.left < 0 ? "Lewat hari ini" : "Sisa hari ini"}</dt>
            <dd className={`text-right font-semibold ${open.left < 0 ? "text-destructive" : ""}`}>
              <Money value={Math.abs(open.left)} />
            </dd>
            <dt className="text-muted">Terpakai hari ini</dt>
            <dd className="text-right">
              <Money value={open.used} />
            </dd>
            <dt className="text-muted">Terpakai bulan ini</dt>
            <dd className="text-right">
              <Money value={open.spent} />
            </dd>
            <dt className="text-muted">Anggaran</dt>
            <dd className="text-right">
              <Money value={open.budget} />
            </dd>
          </dl>
        </div>
      )}
    </div>
  );
}
