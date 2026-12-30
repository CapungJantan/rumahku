import { useEffect, useRef, useState } from "react";
import { Receipt } from "lucide-react";
import { dailyAllowance, type AllowanceInput } from "@/lib/daily-allowance";
import { toISODate } from "@/lib/format";
import { Card, Eyebrow } from "@/components/app/ui";
import { Money } from "@/components/app/money";
import { CATEGORY_ICONS } from "@/components/app/category-icons";
import { categoryOf } from "@/lib/category-icon";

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
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { items, quota, left, daysLeft } = dailyAllowance(categories, toISODate(new Date()));

  // Rincian melayang ditutup saat menyentuh di luar kartu atau menekan Escape.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!items.length) return null;

  const colorOf = (index: number) => COLORS[index % COLORS.length];
  const total = Math.max(
    1,
    items.reduce((sum, i) => sum + Math.max(i.quota, i.left, 0), 0),
  );
  const toggle = () => setOpen((current) => !current);

  return (
    <div ref={root} className="relative">
      <Card className="bg-surface border border-line">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={open}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            toggle();
          }}
          className="cursor-pointer space-y-2.5 p-0.5"
        >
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
                style={{
                  width: `${(Math.max(0, item.left) / total) * 100}%`,
                  background: colorOf(index),
                }}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {items.map((item, index) => (
              <span key={item.id} className="flex items-center gap-1.5 text-[12px] text-ink">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorOf(index) }} />
                {item.name}
              </span>
            ))}
          </div>
        </div>
      </Card>

      {open && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1 max-h-[60vh] space-y-3 overflow-y-auto rounded-[20px] border border-line bg-surface p-3.5 shadow-float">
          {items.map((item, index) => {
            const key = categoryOf(item.name);
            const Icon = key === "lainnya" ? Receipt : CATEGORY_ICONS[key];
            const rest = item.quota > 0 ? Math.max(0, Math.min(1, item.left / item.quota)) : 0;
            return (
              <li key={item.id} className="flex items-center gap-3">
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white"
                  style={{ background: colorOf(index) }}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex justify-between gap-2 text-[13px] font-semibold">
                    <span className="truncate">{item.name}</span>
                    <span className={item.left < 0 ? "text-destructive" : ""}>
                      {item.left < 0 && "Lewat "}
                      <Money value={Math.abs(item.left)} />
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-sand">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${rest * 100}%`, background: colorOf(index) }}
                    />
                  </div>
                  <p className="text-[11px] text-muted">
                    Hari ini terpakai <Money value={item.used} /> dari <Money value={item.quota} />
                  </p>
                  <p className="text-[11px] text-muted">
                    Bulan ini <Money value={item.spent} /> dari <Money value={item.budget} />
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
