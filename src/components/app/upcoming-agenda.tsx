import { useEffect, useState } from "react";
import { Empty, SectionTitle } from "@/components/app/ui";
import { buildAgenda, type AgendaItem } from "@/lib/agenda";
import type { EventRow, Task } from "@/lib/data";
import { dayLong, hhmm, parseDate, shortDate, toISODate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  events: EventRow[];
  tasks: Task[];
  members: { id: string; name: string }[];
  now: Date;
};

export function UpcomingAgenda({ events, tasks, members, now }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const today = toISODate(now);
  const days = buildAgenda(events, tasks, today, 3);
  const nameOf = (id: string | null) =>
    (id ? members.find((m) => m.id === id)?.name : null) ?? "Semua";

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  return (
    <section className="bg-surface rounded-[28px] p-5">
      <SectionTitle action="Lihat semua" to="/kalender">
        Agenda terdekat
      </SectionTitle>
      <div className="mt-3 space-y-3">
        {days.map((day) => {
          const isToday = day.date === today;
          const date = parseDate(day.date);
          return (
            <div key={day.date} className="flex items-stretch gap-3">
              {/* Kotak tanggal di kiri */}
              <div
                aria-label={isToday ? "Hari ini" : shortDate(date)}
                className={cn(
                  "flex h-[72px] w-[52px] shrink-0 flex-col items-center justify-center self-start rounded-xl text-[12px] leading-[18px]",
                  isToday ? "bg-terra text-surface" : "bg-sand text-ink",
                )}
              >
                <span>{date.toLocaleDateString("id-ID", { weekday: "short" })}</span>
                <span className="text-[20px] font-semibold leading-6">{date.getDate()}</span>
                <span>{date.toLocaleDateString("id-ID", { month: "short" })}</span>
              </div>
              {/* Garis waktu; satu acara berada di tengah kotak tanggal */}
              <ul
                className={cn(
                  "flex min-h-[72px] min-w-0 flex-1 flex-col justify-center border-l-2 pl-3.5",
                  isToday ? "border-terra" : "border-line",
                )}
              >
                {day.items.map((item) => {
                  const isOpen = selectedId === item.id;
                  const note = item.note.trim();
                  return (
                    <li key={item.id} className="relative">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`Detail ${item.title}`}
                        onClick={() => setSelectedId((v) => (v === item.id ? null : item.id))}
                        className="flex w-full items-start gap-2.5 py-1.5 text-left text-[14px] leading-5"
                      >
                        <span className="relative w-[42px] shrink-0 font-semibold">
                          {/* Titik: tengahnya sejajar baris pertama tulisan */}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute -left-5 top-[5px] h-2.5 w-2.5 rounded-full",
                              isToday ? "bg-terra" : "bg-muted",
                            )}
                          />
                          {item.start ? hhmm(item.start) : "Tugas"}
                        </span>
                        <span className="min-w-0 break-words font-semibold">
                          {item.title}{" "}
                          <span className="font-normal text-muted">({nameOf(item.memberId)})</span>
                          {note && (
                            <span className="line-clamp-2 text-[12px] font-normal leading-[17px] text-muted">
                              {note}
                            </span>
                          )}
                        </span>
                      </button>

                      {/* Kartu melayang seperti pilihan edit foto di menu Keluarga */}
                      {isOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-[65]"
                            onClick={() => setSelectedId(null)}
                          />
                          <div className="absolute left-[52px] top-full z-[70] mt-1 w-[200px] rounded-2xl border border-line bg-surface px-3 py-2.5 shadow-xl animate-in fade-in zoom-in-95 duration-150">
                            <AgendaDetail item={item} who={nameOf(item.memberId)} />
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        {!days.length && <Empty title="Belum ada agenda mendatang" />}
      </div>
    </section>
  );
}

function AgendaDetail({ item, who }: { item: AgendaItem; who: string }) {
  const date = parseDate(item.date);
  const [weekday] = dayLong(date).split(",");
  const endsLater = item.end && toISODate(item.end) !== item.date;
  const time =
    item.start && item.end
      ? `${hhmm(item.start)} – ${endsLater ? `${shortDate(item.end)}, ` : ""}${hhmm(item.end)}`
      : null;
  const note = item.type === "task" ? `${who} · ${item.xp} XP` : item.note.trim() || null;

  return (
    <div className="space-y-0.5 text-left">
      <p className="text-[12px] font-semibold text-ink">
        {weekday}, {shortDate(date)} {date.getFullYear()}
      </p>
      {time && <p className="text-[12px] text-ink">{time}</p>}
      {note && (
        <p className="whitespace-pre-wrap break-words pt-0.5 text-[11.5px] text-muted">{note}</p>
      )}
    </div>
  );
}
