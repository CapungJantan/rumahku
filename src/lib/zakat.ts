/** Hitungan zakat. Angka acuan bawaan mengikuti ketetapan BAZNAS 2026 dan bisa diubah pengguna. */
export const ZAKAT_DEFAULTS = {
  nisabPenghasilan: 7_640_144, // per bulan
  fitrah: 50_000, // per jiwa
  fidyah: 65_000, // per jiwa per hari
  hargaEmas: 0, // per gram, diisi pengguna
  targetSedekah: 0, // per bulan
};
export type ZakatSettings = typeof ZAKAT_DEFAULTS;

export const NISAB_EMAS_GRAM = 85;
export const NISAB_GABAH_KG = 653;
const RATE = 0.025;

export const zakatFitrah = (jiwa: number, tarif: number) => jiwa * tarif;
export const fidyah = (hari: number, tarif: number) => hari * tarif;

export function zakatPenghasilan(penghasilan: number, nisab: number) {
  const wajib = penghasilan >= nisab;
  return { wajib, zakat: wajib ? Math.round(penghasilan * RATE) : 0 };
}

/** Maal dan dagang: harta dikurangi utang jatuh tempo, nisab 85 gram emas, haul 1 tahun. */
export function zakatMaal(harta: number, utang: number, hargaEmas: number, haul: boolean) {
  const bersih = Math.max(0, harta - utang);
  const nisab = NISAB_EMAS_GRAM * hargaEmas;
  const capaiNisab = nisab > 0 && bersih >= nisab;
  const wajib = capaiNisab && haul;
  return { bersih, nisab, capaiNisab, wajib, zakat: wajib ? Math.round(bersih * RATE) : 0 };
}

/** Pertanian: 5% jika pengairan berbiaya, 10% jika tadah hujan atau alami. */
export function zakatPertanian(panenKg: number, hargaPerKg: number, berbiaya: boolean) {
  const wajib = panenKg >= NISAB_GABAH_KG;
  return { wajib, zakat: wajib ? Math.round(panenKg * hargaPerKg * (berbiaya ? 0.05 : 0.1)) : 0 };
}
