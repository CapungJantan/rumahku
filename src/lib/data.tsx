import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type TableName = keyof Tables;
export type Row<K extends TableName> = Tables[K]["Row"];
export type Member = Row<"family_members">;
export type Wallet = Row<"wallets">;
export type Tx = Row<"transactions">;
export type Category = Row<"categories">;
export type Goal = Row<"goals">;
export type EventRow = Row<"events">;
export type Task = Row<"tasks">;
export type Message = Row<"messages">;
export type RequestRow = Row<"requests">;
export type Arisan = Row<"arisan">;
export type Journal = Row<"journals">;
export type Bill = Row<"bills">;
export type Family = Row<"families">;

// Loose handle: table names are dynamic here; row types come from Row<K>.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = supabase as unknown as { from: (t: string) => any };

const ORDER: Partial<Record<TableName, [string, boolean]>> = {
  categories: ["name", true],
  events: ["start_at", true],
  wallets: ["sort", true],
  transactions: ["date", false],
  messages: ["created_at", true],
  family_members: ["created_at", true],
  tasks: ["due_date", true],
  goals: ["created_at", true],
  bills: ["due_date", true],
  arisan: ["next_date", true],
};

export function useRows<K extends TableName>(table: K) {
  return useQuery({
    queryKey: [table],
    queryFn: async () => {
      const [col, asc] = ORDER[table] ?? ["created_at", false];
      const { data, error } = await db.from(table).select("*").order(col, { ascending: asc }).limit(2000);
      if (error) throw error;
      return (data ?? []) as Row<K>[];
    },
  });
}

/** Runs a write, shows a friendly error, refreshes the given tables. */
export function useWrite() {
  const qc = useQueryClient();
  return async (p: PromiseLike<{ error: { message: string } | null }>, tables: TableName[], ok?: string) => {
    const { error } = await p;
    if (error) {
      toast.error(error.message.includes("row-level security") ? "Kamu tidak punya izin untuk ini." : error.message);
      return false;
    }
    tables.forEach((t) => qc.invalidateQueries({ queryKey: [t] }));
    if (ok) toast.success(ok);
    return true;
  };
}

type Ctx = { userId: string; me: Member; family: Family; members: Member[]; isParent: boolean };
const FamilyCtx = createContext<Ctx | null>(null);
export function FamilyProvider({ value, children }: { value: Ctx; children: ReactNode }) {
  return <FamilyCtx.Provider value={value}>{children}</FamilyCtx.Provider>;
}
export function useFamily(): Ctx {
  const c = useContext(FamilyCtx);
  if (!c) throw new Error("useFamily outside provider");
  return c;
}
export function memberName(members: Member[], id: string | null | undefined): string {
  return members.find((m) => m.id === id)?.name ?? "—";
}

/** Live sync: one channel per table for the family; invalidates the cached list. */
export function useLiveSync(familyId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const tables = ["messages", "transactions", "tasks", "requests", "events"] as const;
    const ch = supabase.channel(`fam-${familyId}-${Math.random().toString(36).slice(2)}`);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<string>();
    for (const t of tables) {
      ch.on("postgres_changes", { event: "*", schema: "public", table: t, filter: `family_id=eq.${familyId}` }, () => {
        pending.add(t);
        clearTimeout(timer);
        timer = setTimeout(() => { pending.forEach((k) => qc.invalidateQueries({ queryKey: [k] })); pending.clear(); }, 300);
      });
    }
    ch.subscribe();
    return () => { clearTimeout(timer); supabase.removeChannel(ch); };
  }, [familyId, qc]);
}

/** Signed URL for a stored family photo path (bucket is private). */
export function usePhoto(path: string | null | undefined) {
  return useQuery({
    queryKey: ["photo", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.storage.from("family-media").createSignedUrl(path!, 3600);
      return data?.signedUrl ?? null;
    },
  });
}
/** Latar halaman Keluarga: berkas "latar-*" terbaru di folder keluarga. */
export function useFamilyBackground(familyId: string) {
  return useQuery({
    queryKey: ["background", familyId],
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const bucket = supabase.storage.from("family-media");
      const { data: files, error } = await bucket.list(familyId, {
        search: "latar-",
        limit: 1,
        sortBy: { column: "name", order: "desc" },
      });
      if (error) throw error;
      // Berkas ".kosong" menandai bahwa latar sudah dihapus.
      if (!files[0] || files[0].name.endsWith(".kosong")) return null;
      const { data } = await bucket.createSignedUrl(`${familyId}/${files[0].name}`, 3600);
      return data?.signedUrl ?? null;
    },
  });
}
export async function uploadPhoto(familyId: string, file: File, kind: string): Promise<string | null> {
  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${familyId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("family-media").upload(path, file, { upsert: true });
  if (error) { toast.error("Gagal mengunggah foto."); return null; }
  return path;
}
