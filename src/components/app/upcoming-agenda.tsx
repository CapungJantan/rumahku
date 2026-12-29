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
    <section className="px-1 py-2">
      <SectionTitle action="Lihat semua" to="/kalender">
        Agenda terdekat
      </SectionTitle>
      <div className="mt-3 space-y-3">
        {days.map((day) => {
          const isToday = day.date === today;
          const tone = isToday ? "bg-terra text-surface" : "bg-sand text-ink";
          return (
            <div key={day.date}>
              {/* Tanggal kapsul lebih kecil */}
              <div
                className={cn(
                  "w-14 rounded-t-[10px] py-[2px] text-center text-[9.5px] font-semibold leading-tight",
                  tone,
                  isToday && "brightness-75",
                )}
              >
                {isToday ? "Hari ini" : shortDate(parseDate(day.date))}
              </div>
              <ul>
                {day.items.map((item, i) => {
                  const isOpen = selectedId === item.id;
                  return (
                    <li key={item.id} className="relative">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`Detail ${item.title}`}
                        onClick={() => setSelectedId((v) => (v === item.id ? null : item.id))}
                        className="mt-0.5 flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className={cn(
                            "grid h-10 w-14 shrink-0 place-items-center font-semibold",
                            item.start ? "text-[14px]" : "text-[11px]",
                            tone,
                            i === day.items.length - 1 && "rounded-b-[10px]",
                          )}
                        >
                          {item.start ? hhmm(item.start) : "Tugas"}
                        </span>
                        <span className="min-w-0 break-words text-[14px] font-semibold">
                          {item.title}{" "}
                          <span className="font-normal text-muted">({nameOf(item.memberId)})</span>
                        </span>
                      </button>

                      {/* Kartu melayang seperti pilihan edit foto di menu Keluarga */}
                      {isOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-[65]"
                            onClick={() => setSelectedId(null)}
                          />
                          <div className="absolute left-16 top-full z-[70] mt-1 w-[200px] rounded-2xl border border-line bg-surface px-3 py-2.5 shadow-xl animate-in fade-in zoom-in-95 duration-150">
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
  const note =
    item.type === "task" ? `${who} · ${item.xp} XP` : item.note.trim() || null;

  return (
    <div className="space-y-0.5 text-left">
      <p className="text-[12px] font-semibold text-ink">
        {weekday}, {shortDate(date)} {date.getFullYear()}
      </p>
      {time && <p className="text-[12px] text-ink">{time}</p>}
      {note && (
        <p className="whitespace-pre-wrap break-words pt-0.5 text-[11.5px] text-muted">
          {note}
        </p>
      )}
    </div>
  );
}
