// Menebak ikon dari nama/kategori. Urutan penting: aturan pertama yang cocok dipakai.
const RULES = [
  ["listrik", /\b(listrik|pln|token)\b/],
  ["air", /\b(air|pdam|galon)\b/],
  ["internet", /\b(internet|wifi|wi-fi|indihome|biznet)\b/],
  ["pulsa", /\b(pulsa|kuota|telepon|hp|ponsel)\b/],
  ["gas", /\b(gas|elpiji|lpg)\b/],
  ["langganan", /\b(netflix|spotify|youtube|langganan|tv)\b/],
  ["gadget", /\b(laptop|komputer|gadget|tablet|kamera)\b/],
  ["pendidikan", /\b(sekolah|spp|les|kursus|kuliah|pendidikan|buku|seragam)\b/],
  ["kesehatan", /\b(bpjs|dokter|obat|klinik|rumah sakit|kesehatan|vitamin|imunisasi)\b/],
  ["asuransi", /\b(asuransi|premi)\b/],
  ["kendaraan", /\b(motor|mobil|bensin|servis|service|stnk|kendaraan|parkir)\b/],
  ["pajak", /\b(pajak|pbb)\b/],
  ["rumah", /\b(sewa|kontrakan|kos|kpr|rumah|renovasi|ipl|sampah|keamanan)\b/],
  ["cicilan", /\b(cicilan|kredit|angsuran|utang|hutang|paylater|pinjaman)\b/],
  ["ibadah", /\b(zakat|infaq|infak|sedekah|donasi|qurban|kurban|umrah|umroh|haji)\b/],
  ["liburan", /\b(libur|liburan|wisata|mudik|tiket|hotel)\b/],
  ["darurat", /\b(darurat)\b/],
  ["pernikahan", /\b(nikah|menikah|pernikahan|wedding)\b/],
  ["hadiah", /\b(hadiah|kado|ulang tahun|sepatu|baju|mainan)\b/],
  ["belanja", /\b(belanja|sembako|dapur|makan|jajan|susu)\b/],
  ["arisan", /\b(arisan|iuran)\b/],
  ["hewan", /\b(kucing|anjing|hewan|peliharaan)\b/],
  ["tabungan", /\b(tabungan|investasi|emas|nabung)\b/],
] as const;

export type CategoryKey = (typeof RULES)[number][0] | "tugas" | "acara" | "pengajuan" | "lainnya";

export function categoryOf(text: string, fallback: CategoryKey = "lainnya"): CategoryKey {
  const t = text.toLowerCase();
  return RULES.find(([, pattern]) => pattern.test(t))?.[0] ?? fallback;
}
