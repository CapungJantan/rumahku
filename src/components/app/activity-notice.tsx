import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/data";
import { activityText, mergeEdits, unreadCount, type Activity } from "@/lib/activity";
import { Money } from "./money";

/** Spanduk notifikasi aktivitas keluarga, bergaya sama dengan persetujuan usulan di Wishlist. */
export function ActivityNotice({
  familyId,
  meId,
  members,
}: {
  familyId: string;
  meId: string;
  members: { id: string; name: string }[];
}) {
  const qc = useQueryClient();
  const storageKey = `ruma-activity-seen:${meId}`;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => {
    try {
      return Number(localStorage.getItem(storageKey)) || 0;
    } catch {
      return 0;
    }
  });

  const queryKey = ["activity", familyId, meId];
  const { data = [] } = useQuery({
    queryKey,
    // Hak lihat (orang tua / anak) diatur oleh RLS di database.
    queryFn: async () => {
      const { data, error } = await db
        .from("activity_log")
        .select("*")
        .eq("family_id", familyId)
        .order("id", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Activity[];
    },
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`activity-${familyId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "activity_log",
          filter: `family_id=eq.${familyId}`,
        },
        () => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            void qc.invalidateQueries({ queryKey: ["activity", familyId] });
            void qc.invalidateQueries({ queryKey: ["beranda"] });
          }, 300);
        },
      )
      .subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [familyId, qc]);

  const list = mergeEdits(data);
  const unread = unreadCount(list, seen);
  if (unread === 0) return null;

  function markRead() {
    const latest = list[0]!.id;
    setSeen(latest);
    setOpen(false);
    try {
      localStorage.setItem(storageKey, String(latest));
    } catch {
      /* penyimpanan tidak tersedia */
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left bg-[#8FC2EE]/20 border border-[#8FC2EE]/50 rounded-2xl p-3 flex items-center justify-between text-[12px] text-ink active:opacity-85 transition-opacity select-none"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#1A4F7C] shrink-0 animate-pulse" />
          <span className="truncate">
            Ada <b>{unread}</b> aktivitas baru di keluarga
          </span>
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#1A4F7C] text-white font-semibold text-[11px] shrink-0 ml-2 flex items-center gap-1 shadow-sm">
          Lihat <span className="text-[9px]">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 right-0 mt-2 p-3 bg-surface border border-[#8FC2EE]/50 rounded-2xl shadow-xl z-40 space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-1 border-b border-line/40">
              <span className="text-[12px] font-semibold text-ink">Aktivitas Keluarga</span>
              <button
                type="button"
                onClick={markRead}
                className="text-[11px] font-semibold text-terra py-1"
              >
                Tandai dibaca
              </button>
            </div>
            <ul className="space-y-2 max-h-[260px] overflow-y-auto no-scrollbar pr-0.5">
              {list.map((a) => (
                <li
                  key={a.id}
                  className={`p-2.5 bg-sand/30 rounded-xl border flex items-start justify-between gap-2 ${a.id > seen ? "border-[#8FC2EE]" : "border-line/50"}`}
                >
                  <div className="min-w-0">
                    <span className="text-[13px] text-ink block break-words">
                      <b>
                        {a.actor_id
                          ? (members.find((m) => m.id === a.actor_id)?.name ?? "Anggota")
                          : "Otomatis"}
                      </b>{" "}
                      {activityText(a)}
                    </span>
                    <span className="text-[11px] text-muted block mt-0.5 break-words">
                      {a.title ? `${a.title} · ` : ""}
                      {new Date(a.created_at).toLocaleString("id-ID", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  {a.amount != null && (
                    <span className="font-bold text-[13px] text-terra shrink-0">
                      <Money short value={a.amount} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
