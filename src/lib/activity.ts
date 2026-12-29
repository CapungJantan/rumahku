export type Activity = {
  id: number;
  actor_id: string | null;
  entity: string;
  record_id: string;
  action: "insert" | "update" | "delete";
  tx_type: "income" | "expense" | "transfer" | null;
  title: string;
  created_at: string;
};

const ENTITY: Record<string, string> = {
  wallets: "dompet",
  goals: "goal",
  bills: "tagihan",
  debts: "utang/piutang",
  installments: "cicilan",
  wishlist_items: "wishlist",
  assets: "aset",
  asset_expenses: "biaya aset",
  categories: "kategori/budget",
  arisan: "arisan",
  events: "agenda",
  tasks: "tugas",
  requests: "pengajuan",
  messages: "pesan chat",
  journals: "jurnal",
  family_members: "anggota",
  families: "profil keluarga",
};
const TX = { income: "pemasukan", expense: "pengeluaran", transfer: "transfer" } as const;
const VERB = { insert: "menambahkan", update: "mengubah", delete: "menghapus" } as const;

/**
 * Edit transaksi di aplikasi = hapus lalu simpan ulang dengan id yang sama.
 * Pasangan itu ditampilkan sebagai satu "mengubah". Masukan diurutkan dari yang terbaru.
 */
export function mergeEdits(list: Activity[]): Activity[] {
  const out: Activity[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i]!;
    const older = list
      .slice(i + 1, i + 10)
      .findIndex(
        (b) =>
          a.action === "insert" &&
          b.action === "delete" &&
          b.entity === a.entity &&
          b.record_id === a.record_id &&
          Date.parse(a.created_at) - Date.parse(b.created_at) < 60_000,
      );
    if (older === -1) {
      out.push(a);
      continue;
    }
    out.push({ ...a, action: "update" });
    list = list.filter((_, k) => k !== i + 1 + older);
  }
  return out;
}

export function activityText(a: Activity): string {
  const what =
    a.entity === "transactions"
      ? a.tx_type
        ? TX[a.tx_type]
        : "transaksi"
      : (ENTITY[a.entity] ?? "data");
  return `${VERB[a.action]} ${what}`;
}

export const unreadCount = (list: Activity[], lastSeenId: number) =>
  list.filter((a) => a.id > lastSeenId).length;
