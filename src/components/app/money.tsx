import { cn } from "@/lib/utils";
import { rp, rpShort } from "@/lib/format";

/**
 * Angka rupiah dengan huruf Sora. `widest` dipakai di daftar Laporan: tanda, "Rp",
 * dan angka jadi kolom tetap, dan angka terpanjang berjarak satu spasi dari "Rp".
 */
export function Money({ value, short, sign, widest, className }: {
  value: number; short?: boolean; sign?: "+" | "−" | ""; widest?: number; className?: string;
}) {
  const format = short ? rpShort : rp;
  const text = format(Number(value));
  if (widest === undefined) return <span className={cn("font-num", className)}>{sign}{text}</span>;
  // Angka negatif tidak muncul di daftar ini; tanda diberikan lewat `sign`.
  const digits = (n: number) => format(Math.abs(n)).slice(3);
  return (
    <span className={cn("font-num inline-flex items-baseline whitespace-pre", className)}>
      <span className="w-[1.1em] text-center">{sign}</span>
      <span>Rp </span>
      <span className="inline-grid text-right">
        <span aria-hidden className="invisible col-start-1 row-start-1">{digits(widest)}</span>
        <span className="col-start-1 row-start-1">{digits(value)}</span>
      </span>
    </span>
  );
}
