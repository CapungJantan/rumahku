import { queryOptions } from "@tanstack/react-query";
import { db } from "./data";
import { appQueryPolicy } from "./performance";

export const ASSET_CATEGORIES = [
  { id: "emas", label: "Emas" },
  { id: "properti", label: "Properti" },
  { id: "kendaraan", label: "Kendaraan" },
  { id: "investasi", label: "Investasi" },
  { id: "elektronik", label: "Elektronik" },
  { id: "lainnya", label: "Lainnya" },
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number]["id"];

export type Asset = {
  id: string;
  category: AssetCategory;
  name: string;
  value: number;
  buy_value: number;
  buy_date: string | null;
  gold_grams: number;
  gold_karat: number;
  note: string;
};
export type ExpenseKind = "maintenance" | "pajak";
export type AssetExpense = {
  id: string;
  asset_id: string;
  kind: ExpenseKind;
  item: string;
  cost: number;
  due_date: string | null;
  note: string;
  status: "usulan" | "selesai";
  done_at: string | null;
};

/** Item siap pilih per jenis aset. Biaya diisi sendiri karena berbeda di tiap daerah. */
export const PRESETS: Record<AssetCategory, Record<ExpenseKind, string[]>> = {
  properti: {
    maintenance: [
      "Cat dinding",
      "Atap & talang",
      "Pipa & pompa air",
      "Instalasi listrik",
      "Servis AC",
      "Sedot WC",
      "Anti rayap",
      "Iuran lingkungan",
    ],
    pajak: ["PBB", "BPHTB", "PPh sewa"],
  },
  kendaraan: {
    maintenance: [
      "Ganti oli mesin",
      "Servis berkala",
      "Ban",
      "Aki",
      "Kampas rem",
      "Filter udara",
      "Busi",
      "Asuransi",
    ],
    pajak: ["PKB tahunan (STNK)", "Pajak 5 tahunan & plat", "SWDKLLJ", "Balik nama"],
  },
  elektronik: { maintenance: ["Servis", "Suku cadang", "Baterai", "Pembersihan"], pajak: [] },
  emas: {
    maintenance: ["Sewa brankas (SDB)", "Cetak / sertifikat", "Biaya titip"],
    pajak: ["PPh penjualan emas"],
  },
  investasi: {
    maintenance: ["Biaya pengelolaan", "Biaya transaksi", "Biaya kustodian"],
    pajak: ["PPh dividen", "PPh capital gain"],
  },
  lainnya: { maintenance: ["Perawatan rutin", "Perbaikan"], pajak: [] },
};

/** Nilai emas pada harga per gram emas murni (24K). */
export const goldValue = (grams: number, karat: number, pricePerGram: number) =>
  Math.round(
    Math.max(0, grams) * (Math.min(24, Math.max(0, karat)) / 24) * Math.max(0, pricePerGram),
  );

/** Emas mengikuti harga terbaru; bila harga tidak tersedia, pakai nilai tersimpan. */
export const assetValue = (
  a: Pick<Asset, "category" | "value" | "gold_grams" | "gold_karat">,
  goldPrice: number | null,
) =>
  a.category === "emas" && goldPrice && Number(a.gold_grams) > 0
    ? goldValue(Number(a.gold_grams), Number(a.gold_karat), goldPrice)
    : Number(a.value) || 0;

export const proposedTotal = (list: Pick<AssetExpense, "status" | "cost">[]) =>
  list.reduce((s, e) => s + (e.status === "usulan" ? Number(e.cost) || 0 : 0), 0);

/** Tabel belum dibuat di database (lihat docs/lovable-aset.md). */
export const isMissingTable = (error: unknown) => {
  const code = (error as { code?: string } | null)?.code;
  return code === "42P01" || code === "PGRST205";
};

export const ASSETS_KEY = ["keuangan", "aset"] as const;
export const assetsQuery = () =>
  queryOptions({
    ...appQueryPolicy,
    queryKey: ASSETS_KEY,
    retry: (n, error) => !isMissingTable(error) && n < 2,
    queryFn: async () => {
      const [assets, expenses] = await Promise.all([
        db.from("assets").select("*").order("created_at", { ascending: false }).limit(1000),
        db.from("asset_expenses").select("*").order("created_at", { ascending: false }).limit(2000),
      ]);
      if (assets.error) throw assets.error;
      if (expenses.error) throw expenses.error;
      return { assets: assets.data as Asset[], expenses: expenses.data as AssetExpense[] };
    },
  });

export function parseGoldSpot(json: unknown): { price: number; at: string | null; stale: boolean } {
  const j = json as {
    xau?: { price?: number; currency?: string; unit?: string };
    price_as_of?: string;
    updated_at?: string;
    stale?: boolean;
    data_state?: { status?: string };
  };
  const price = Number(j?.xau?.price);
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    j.xau?.currency !== "IDR" ||
    j.xau?.unit !== "gram"
  ) {
    throw new Error("Harga emas tidak terbaca.");
  }
  return {
    price: Math.round(price),
    at: j.price_as_of ?? j.updated_at ?? null,
    stale: Boolean(j.stale),
  };
}

export type GoldPriceData = {
  price: number;
  sellPrice: number;
  buybackPrice: number | null;
  at: string | null;
  stale: boolean;
  sourceName: string;
  sourceUrl: string;
};

type LogamMuliaRow = {
  material?: string;
  materialType?: string;
  weight?: number;
  sellPrice?: number;
  buybackPrice?: number;
  currency?: string;
  recordedDate?: string;
  displayName?: string;
  urlHomepage?: string;
};

export function parseAntamPrice(
  json: unknown,
  fallbackName: string,
  fallbackUrl: string,
): GoldPriceData {
  const j = json as { success?: boolean; timestamp?: string; data?: LogamMuliaRow[] };
  const rows = Array.isArray(j?.data) ? j.data : [];
  const antamRows = rows.filter(
    (r) =>
      r.material === "gold" &&
      r.weight === 1 &&
      r.currency === "IDR" &&
      Number(r.sellPrice) > 0 &&
      /antam/i.test(r.materialType ?? ""),
  );
  // Prioritaskan baris Antam yang juga memiliki harga buyback
  const picked =
    antamRows.find((r) => Number(r.buybackPrice) > 0) ?? antamRows[0];

  if (!picked) {
    throw new Error("Harga emas Antam tidak terbaca.");
  }

  const sellPrice = Math.round(Number(picked.sellPrice));
  const rawBuyback = Number(picked.buybackPrice);
  const buybackPrice = Number.isFinite(rawBuyback) && rawBuyback > 0 ? Math.round(rawBuyback) : null;

  return {
    // Nilai hitung aset emas memakai buyback (nilai cair); ubah ke sellPrice bila ingin harga jual
    price: buybackPrice ?? sellPrice,
    sellPrice,
    buybackPrice,
    at: j.timestamp ?? picked.recordedDate ?? null,
    stale: false,
    sourceName: picked.displayName || fallbackName,
    sourceUrl: picked.urlHomepage || fallbackUrl,
  };
}

const GOLD_SOURCES = [
  {
    endpoint: "https://logam-mulia-api.iamutaki.workers.dev/api/prices/hargaemas-com",
    name: "hargaemas.com",
    url: "https://www.hargaemas.com",
  },
  {
    endpoint: "https://logam-mulia-api.iamutaki.workers.dev/api/prices/hargaemas-net",
    name: "harga-emas.net",
    url: "https://harga-emas.net",
  },
] as const;

/** Harga emas Antam 1 gram (jual & buyback) dari hargaemas-com, cadangan hargaemas-net. */
export const goldPriceQuery = () =>
  queryOptions({
    queryKey: ["harga-emas"],
    staleTime: 5 * 60_000,
    refetchInterval: 15 * 60_000,
    refetchIntervalInBackground: false,
    queryFn: async ({ signal }) => {
      let lastError: unknown;
      for (const src of GOLD_SOURCES) {
        try {
          const res = await fetch(src.endpoint, { signal });
          if (!res.ok) throw new Error(`Gagal memuat ${src.name}.`);
          return parseAntamPrice(await res.json(), src.name, src.url);
        } catch (err) {
          lastError = err;
        }
      }
      throw lastError instanceof Error ? lastError : new Error("Harga emas belum bisa diambil.");
    },
  });


/** Harga spot dunia dalam Rupiah per gram (bukan harga jual/buyback Antam). */
export const goldPriceQuery = () =>
  queryOptions({
    queryKey: ["harga-emas"],
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
    queryFn: async ({ signal }) => {
      const res = await fetch("https://xaus.com/api/v1/spot?currency=IDR&unit=gram", { signal });
      if (!res.ok) throw new Error("Harga emas belum bisa diambil.");
      return parseGoldSpot(await res.json());
    },
  });
