import { supabase } from "@/integrations/supabase/client";
import { isMissingTable } from "./assets";

// Urutan penting: tabel induk dipulihkan lebih dulu daripada yang merujuknya.
export const BACKUP_TABLES = [
  "wallets",
  "categories",
  "debts",
  "bills",
  "events",
  "tasks",
  "goals",
  "transactions",
  "wishlist_items",
  "assets",
  "asset_expenses",
  "requests",
  "arisan",
  "journals",
  "messages",
] as const;

const PAGE = 1000;
type Row = Record<string, unknown> & { id: string };
export type BackupData = Partial<Record<(typeof BACKUP_TABLES)[number], Row[]>>;

/** Baca seluruh isi tabel keluarga, halaman demi halaman. Gagal satu = gagal semua. */
export async function collectBackup(familyId: string): Promise<BackupData> {
  const result: BackupData = {};
  for (const table of BACKUP_TABLES) {
    const rows: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await (supabase.from(table as "wallets") as any)
        .select("*")
        .eq("family_id", familyId)
        .order("id")
        .range(from, from + PAGE - 1);
      // Tabel Aset baru ada setelah migrasi (docs/lovable-aset.md); jangan gagalkan cadangan.
      if (error && table.startsWith("asset") && isMissingTable(error)) break;
      if (error) throw new Error(`Gagal membaca data ${table}. Cadangan dibatalkan.`);
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    result[table] = rows;
  }
  return result;
}

/** Gabungkan data cadangan; kembalikan jumlah baris yang tersimpan dan yang ditolak. */
export async function restoreBackup(familyId: string, data: BackupData) {
  let saved = 0;
  let failed = 0;
  for (const table of BACKUP_TABLES) {
    const rows = (data[table] ?? []).map((r) => ({ ...r, family_id: familyId }));
    for (let from = 0; from < rows.length; from += PAGE) {
      const batch = rows.slice(from, from + PAGE);
      const { error } = await (supabase.from(table as "wallets") as any).upsert(batch);
      if (!error) {
        saved += batch.length;
        continue;
      }
      // Satu baris ditolak menggagalkan seluruh kelompok: ulangi satu per satu.
      for (const row of batch) {
        const one = await (supabase.from(table as "wallets") as any).upsert(row);
        if (!one.error) {
          saved += 1;
          continue;
        }
        // Baris yang sudah ada tetapi tidak boleh ditimpa bukan data yang hilang.
        const found = await (supabase.from(table as "wallets") as any).select("id").eq("id", row.id);
        if (found.error || !found.data?.length) failed += 1;
      }
    }
  }
  return { saved, failed };
}
