import { Money } from "@/components/app/money";

type Month = { key: string; label: string; inc: number; exp: number };

const juta = (n: number) => (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 });
const CSS = `
.kas-bar { transform-box: fill-box; transform-origin: bottom; animation: kas-naik .9s ease-out backwards }
@keyframes kas-naik { from { transform: scaleY(0) } }
@media (prefers-reduced-motion: reduce) { .kas-bar { animation: none } }
`;

/** Grafik arus kas: bar pemasukan dan pengeluaran, sisa per bulan, dan rata-rata pengeluaran. */
export function CashflowChart({ months }: { months: Month[] }) {
  const data = months.slice(-5);
  const max = Math.max(1, ...data.flatMap((m) => [m.inc, m.exp]));
  const rata = data.reduce((t, m) => t + m.exp, 0) / (data.length || 1);
  const y = (v: number) => 180 - (v / max) * 160;
  const lebar = 312 / (data.length || 1);

  return (
    <div className="space-y-2">
      <style>{CSS}</style>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        <span><span className="text-sage">■</span> Masuk</span>
        <span><span className="text-terra">■</span> Keluar</span>
        <span>┄ Rata-rata keluar <Money short value={rata} /></span>
        <span className="ml-auto">dalam juta</span>
      </div>
      <svg viewBox="0 0 342 236" width="100%" role="img" aria-label="Grafik arus kas bulanan">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <path d={`M28 ${y(max * f)}H340`} className="stroke-line" />
            <text x="24" y={y(max * f) + 3} textAnchor="end" fontSize="9" className="fill-muted">{juta(max * f)}</text>
          </g>
        ))}
        {data.map((m, i) => {
          const x = 28 + lebar * i + lebar / 2;
          const sisa = m.inc - m.exp;
          return (
            <g key={m.key}>
              {i === data.length - 1 && <rect x={x - 29} y="2" width="58" height="232" rx="10" className="fill-sand/50" />}
              {[{ v: m.inc, dx: -21, warna: "fill-sage" }, { v: m.exp, dx: 2, warna: "fill-terra" }].map((b) => (
                <g key={b.warna}>
                  <rect className={`kas-bar ${b.warna}`} style={{ animationDelay: `${i * 0.1}s` }} x={x + b.dx} y={y(b.v)} width="19" height={180 - y(b.v)} rx="4" />
                  <text x={x + b.dx + 9.5} y={y(b.v) - 4} textAnchor="middle" fontSize="9" fontWeight="700" className="fill-ink">{juta(b.v)}</text>
                </g>
              ))}
              <text x={x} y="197" textAnchor="middle" fontSize="11" className="fill-ink">{m.label}</text>
              <text x={x} y="214" textAnchor="middle" fontSize="11" fontWeight="700" className={sisa >= 0 ? "fill-sage" : "fill-terra"}>
                {sisa >= 0 ? "+" : "−"}{juta(Math.abs(sisa))}
              </text>
              <text x={x} y="228" textAnchor="middle" fontSize="9" className="fill-muted">
                {m.inc > 0 ? `${Math.round((sisa / m.inc) * 100)}%` : "–"}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="text-[11px] text-muted">Angka bawah: sisa dan persennya dari pemasukan.</p>
    </div>
  );
}
