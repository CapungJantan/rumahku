import { Link } from "@tanstack/react-router";
import type { Goal } from "@/lib/data";
import { categoryOf } from "@/lib/category-icon";
import { goalPct } from "@/lib/finance";
import { CATEGORY_ICONS } from "./category-icons";
import { Money } from "./money";

const TONES = ["var(--terra)", "var(--sage)", "#D99A1E"];
const R = 31;
const LENGTH = 2 * Math.PI * R;

/** Goal berbentuk kartu lengkung: donat persentase, lalu ikon, nama, dan sisa target. */
export function GoalCapsules({ goals }: { goals: Goal[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5">
      {goals.map((g, i) => {
        const pct = goalPct(g.saved, g.target);
        const tone = TONES[i % TONES.length];
        const Icon = CATEGORY_ICONS[categoryOf(g.name, categoryOf(g.category, "tabungan"))];
        const arc = `${(LENGTH * pct) / 100} ${LENGTH}`;
        return (
          <li key={g.id} className="min-w-0">
            <Link to="/goals" className="flex h-full flex-col overflow-hidden rounded-t-full rounded-b-xl border border-line bg-surface motion-safe:transition-transform active:translate-y-0.5">
              <span className="relative mx-auto mt-3 mb-2 block aspect-square w-[68%]">
                <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden="true">
                  <circle cx="40" cy="40" r={R} fill="none" stroke="var(--sand)" strokeWidth="10" />
                  <circle cx="40" cy="40" r={R} fill="none" stroke={tone} strokeWidth="13" strokeDasharray={arc} />
                </svg>
                <span className="absolute inset-0 grid place-items-center text-ink">
                  <span className="text-[15px] font-bold">{pct}<span className="text-[9px]">%</span></span>
                </span>
              </span>
              <span className="mx-2.5 flex items-center gap-2 border-t border-line py-2">
                <Icon size={20} strokeWidth={1.6} aria-hidden="true" className="shrink-0 text-muted" />
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-bold leading-tight">{g.name}</span>
                  <span className="block truncate text-[10px] leading-tight text-muted">
                    kurang <Money short value={Math.max(0, g.target - g.saved)} />
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
