import { useEffect, useRef } from "react";
import type { Goal } from "@/lib/data";
import { goalPct } from "@/lib/finance";

const TONES = ["#C85A32", "#486749", "#D99A1E", "#1F6FB2"];
// Tiga lapis bintang [x%, y%]: lapis yang lebih besar bergerak lebih cepat (efek kedalaman).
const LAPIS = [
  {
    laju: 0.15,
    ukuran: 2,
    redup: 0.5,
    bintang: [
      [4, 8],
      [17, 47],
      [33, 72],
      [48, 30],
      [63, 88],
      [79, 55],
      [95, 36],
    ],
  },
  {
    laju: 0.35,
    ukuran: 3,
    redup: 0.75,
    bintang: [
      [11, 63],
      [29, 16],
      [57, 58],
      [72, 12],
      [88, 78],
    ],
  },
  {
    laju: 0.6,
    ukuran: 4,
    redup: 1,
    bintang: [
      [7, 28],
      [41, 92],
      [68, 42],
      [93, 5],
    ],
  },
];
const CSS = `
@keyframes roket-luncur { from { bottom: 0 } }
@keyframes roket-melayang { 50% { transform: translateY(-5px) } }
@keyframes roket-api { 50% { transform: scaleY(.55); opacity: .8 } }
.roket-naik { animation: roket-luncur 1.4s cubic-bezier(.2,.8,.2,1) backwards }
.roket-badan { animation: roket-melayang 2.6s ease-in-out infinite }
.bintang { transform: scaleY(var(--ekor, 1)); transition: transform .2s ease-out }
.roket-api { transform-origin: 20px 54px; animation: roket-api .28s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .roket-naik, .roket-badan, .roket-api { animation: none } }
`;

/** Goal sebagai roket: makin dekat ke bulan, makin dekat ke target. */
export function GoalRockets({ goals }: { goals: Goal[] }) {
  const langit = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = langit.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lapis = el.querySelectorAll<HTMLElement>("[data-laju]");
    let frame = 0;
    let henti = 0;
    let sebelum = el.getBoundingClientRect().top;
    const gerak = () => {
      frame = 0;
      const { top, height } = el.getBoundingClientRect();
      if (!height) return;
      lapis.forEach((l) => {
        const geser = (((-top * Number(l.dataset["laju"])) % height) + height) % height;
        l.style.transform = `translateY(${geser}px)`;
      });
      // Bintang memanjang jadi garis saat scroll cepat.
      el.style.setProperty("--ekor", String(1 + Math.min(Math.abs(top - sebelum) / 8, 3)));
      sebelum = top;
      window.clearTimeout(henti);
      henti = window.setTimeout(() => el.style.setProperty("--ekor", "1"), 120);
    };
    const saatScroll = () => {
      if (!frame) frame = requestAnimationFrame(gerak);
    };
    // capture: menangkap scroll dari window maupun kontainer di dalamnya.
    document.addEventListener("scroll", saatScroll, { capture: true, passive: true });
    gerak();
    return () => {
      document.removeEventListener("scroll", saatScroll, { capture: true });
      cancelAnimationFrame(frame);
      window.clearTimeout(henti);
    };
  }, []);

  return (
    <div
      ref={langit}
      className="relative isolate overflow-hidden rounded-[28px] bg-[#1F2547] px-2 pt-2 pb-2 text-white"
    >
      <style>{CSS}</style>
      {LAPIS.map((l) => (
        <div
          key={l.laju}
          data-laju={l.laju}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
        >
          {/* Digandakan satu tinggi di atasnya agar putarannya tidak terputus. */}
          {[0, -100].flatMap((geser) =>
            l.bintang.map(([x, y]) => (
              <span
                key={`${x}-${geser}`}
                className="bintang absolute rounded-full bg-white"
                style={{
                  left: `${x}%`,
                  top: `${y! + geser}%`,
                  width: l.ukuran,
                  height: l.ukuran,
                  opacity: l.redup,
                }}
              />
            )),
          )}
        </div>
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
                <span
                  className="roket-naik absolute left-1/2 -ml-[15px]"
                  style={{
                    bottom: `calc((100% - 43px) * ${tinggi})`,
                    animationDelay: `${i * 0.15}s`,
                  }}
                >
                  <svg
                    viewBox="0 0 40 68"
                    width="30"
                    height="51"
                    className="roket-badan -mb-2 block"
                    style={{ animationDelay: `${i * -0.6}s` }}
                  >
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
