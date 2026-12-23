// Urutan giliran menu catat cepat: pemasukan, pengeluaran, transfer, lalu berulang.
export const CATAT_ORDER = ["income", "expense", "transfer"] as const;
export type CatatMode = (typeof CATAT_ORDER)[number];

export function nextCatatMode(current: CatatMode | null): CatatMode {
  if (current === null) return "income";
  const index = CATAT_ORDER.indexOf(current);
  return CATAT_ORDER[(index + 1) % CATAT_ORDER.length] ?? "income";
}
