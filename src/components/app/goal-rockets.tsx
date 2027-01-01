import type { Goal } from "@/lib/data";
import { goalPct } from "@/lib/finance";

const TONES = ["#C85A32", "#486749", "#D99A1E", "#1F6FB2"];
const STARS = [[7, 11], [26, 18], [74, 9], [92, 20]];
const CSS = `
@keyframes roket-luncur { from { bottom: 0 } }
@keyframes roket-melayang { 50% { transform: translateY(-5px) } }
@keyframes roket-api { 50% { transform: scaleY(.55); opacity: .8 } }
.roket-naik { animation: roket-luncur 1.4s cubic-bezier(.2,.8,.2,1) backwards }
.roket-badan { animation: roket-melayang 2.6s ease-in-out infinite }
.roket-api { transform-origin: 20px 54px; animation: roket-api .28s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .roket-naik, .roket-badan, .roket-api { animation: none } }
`;

/** Goal sebagai roket: makin dekat ke bulan, makin dekat ke target. */
export function GoalRockets({ goals }: { goals: Goal[] }) {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#1F2547] px-2 pt-2 pb-2 text-white">
      <style>{CSS}</style>
      {STARS.map(([x, y]) => (
        <span key={x} aria-hidden="true" className="absolute size-1 rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
      <span aria-hidden="true" className="mx-auto block size-7 rounded-full bg-[#F5E3A1]" />
      <ul className="mt-1 flex justify-around">
        {goals.map((g, i) => {
          const pct = goalPct(g.saved, g.target);
          const tinggi = Math.min(100, Math.max(0, pct)) / 100;
          const tone = TONES[i % TONES.length];
          return (
            <li key={g.id} className="min-w-0 flex-1 px-1 text-center">
              <div className="relative h-24" aria-hidden="true">
                <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-l-4 border-dotted border-white/30" />
                <span className="roket-naik absolute left-1/2 -ml-[15px]" style={{ bottom: `calc((100% - 43px) * ${tinggi})`, animationDelay: `${i * 0.15}s` }}>
                  <svg viewBox="0 0 40 68" width="30" height="51" className="roket-badan -mb-2 block" style={{ animationDelay: `${i * -0.6}s` }}>
                    <path className="roket-api" d="M15 54h10q-1 12-5 12t-5-12Z" fill="#F2A93B" />
                    <path d="M9 37 1 54l10-4ZM31 37l8 17-10-4Z" fill={tone} />
                    <path d="M20 1C11 9 7 22 9 38l2 15h18l2-15C33 22 29 9 20 1Z" fill="#FFFDF8" />
                    <circle cx="20" cy="22" r="5.5" fill={tone} />
                  </svg>
                </span>
              </div>
              <span className="mt-1 block truncate text-[12px] font-bold">{g.name}</span>
              <span className="block text-[13px] font-bold text-[#F5E3A1]">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
