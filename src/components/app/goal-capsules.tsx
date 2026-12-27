import { Link } from "@tanstack/react-router";
import type { Goal } from "@/lib/data";
import { categoryOf } from "@/lib/category-icon";
import { goalPct } from "@/lib/finance";
import { CATEGORY_ICONS } from "./category-icons";
import { Money } from "./money";

const TONES = ["var(--terra)", "var(--sage)", "#D99A1E"];
// Lingkaran 80px; bagian tengahnya (diameter 56px) sama dengan tinggi kapsul.
const R = 33;
const LENGTH = 2 * Math.PI * R;

/** Goal berbentuk kapsul ramping dengan lingkaran persentase di luar ujung kirinya. */
export function GoalCapsules({ goals }: { goals: Goal[] }) {
  return (
    <ul className="space-y-2">
      {goals.map((g, i) => {
        const pct = goalPct(g.saved, g.target);
        const tone = TONES[i % TONES.length];
        const Icon = CATEGORY_ICONS[categoryOf(g.name, categoryOf(g.category, "tabungan"))];
        return (
          <li key={g.id}>
            <Link to="/goals" className="relative flex h-20 items-center motion-safe:transition-transform active:translate-y-0.5">
              <span className="ml-10 flex h-14 min-w-0 flex-1 items-stretch overflow-hidden rounded-r-full border-[1.5px] border-ink bg-surface pl-10">
                <span className="grid w-11 shrink-0 place-items-center text-[#FFFFFF]" style={{ backgroundColor: tone }}>
                  <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col justify-center pl-3 pr-5">
                  <span className="truncate text-[13px] font-bold leading-tight">{g.name}</span>
                  <span className="truncate text-[11px] leading-tight text-muted">
                    kurang <Money short value={Math.max(0, g.target - g.saved)} />
                  </span>
                </span>
              </span>
              <span className="absolute left-0 top-0 grid h-20 w-20 place-items-center">
                <svg width="80" height="80" viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden="true">
                  <circle cx="40" cy="40" r="39" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.5" />
                  <circle cx="40" cy="40" r={R} fill="none" stroke="var(--sand)" strokeWidth="9" />
                  <circle cx="40" cy="40" r={R} fill="none" stroke={tone} strokeWidth="9" strokeLinecap="round" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - pct / 100)} />
                </svg>
                <span className="relative text-[17px] font-bold">{pct}<span className="text-[10px]">%</span></span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
