import { cn } from "@/lib/utils";
import { rp, rpShort } from "@/lib/format";

/**
 * Angka rupiah dengan huruf Sora. `column` dipakai di daftar transaksi:
 * tanda, "Rp", dan angka berada di kolom masing-masing agar sejajar antarbaris.
 */
export function Money({ value, short, sign, column, className }: {
  value: number; short?: boolean; sign?: "+" | "−" | ""; column?: boolean; className?: string;
}) {
  const text = (short ? rpShort : rp)(Number(value));
  if (!column) return <span className={cn("font-num", className)}>{sign}{text}</span>;
  const negative = text.startsWith("−");
  return (
    <span className={cn("font-num inline-grid grid-cols-[1.1em_auto_minmax(10ch,auto)] items-baseline whitespace-nowrap", className)}>
      <span className="text-center">{sign || (negative ? "−" : "")}</span>
      <span className="pl-[0.2em]">Rp</span>
      <span className="text-right pl-[0.3em]">{text.slice(negative ? 3 : 2)}</span>
    </span>
  );
}
