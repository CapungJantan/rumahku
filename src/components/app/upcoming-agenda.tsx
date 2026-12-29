import { useState } from "react";
import { Empty, SectionTitle, Sheet } from "@/components/app/ui";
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
  const [selected, setSelected] = useState<AgendaItem | null>(null);
  const [open, setOpen] = useState(false);
  const today = toISODate(now);
  const days = buildAgenda(events, tasks, today, 3);
  const nameOf = (id: string | null) =>
    (id ? members.find((m) => m.id === id)?.name : null) ?? "Semua";

  return (
    <section className="px-1 py-2">
      <SectionTitle action="Kalender ›" to="/kalender">
        Agenda terdekat
      </SectionTitle>
      <div className="mt-3 space-y-3.5">
        {days.map((day) => {
          const isToday = day.date === today;
          const tone = isToday ? "bg-terra text-surface" : "bg-sand text-ink";
          return (
            <div key={day.date}>
              <div
                className={cn(
                  "w-[92px] rounded-t-[16px] py-1 text-center text-[12px] font-semibold",
                  tone,
                  isToday && "brightness-75",
                )}
              >
                {isToday ? "Hari ini" : shortDate(parseDate(day.date))}
              </div>
              <ul>
                {day.items.map((item, i) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`Detail ${item.title}`}
                      onClick={() => {
                        setSelected(item);
                        setOpen(true);
                      }}
                      className="mt-0.5 flex w-full items-center gap-3.5 text-left"
                    >
                      <span
                        className={cn(
                          "grid h-[58px] w-[92px] shrink-0 place-items-center font-semibold",
                          item.start ? "text-[20px]" : "text-[15px]",
                          tone,
                          i === day.items.length - 1 && "rounded-b-[16px]",
                        )}
                      >
                        {item.start ? hhmm(item.start) : "Tugas"}
                      </span>
                      <span className="min-w-0">
                        <span className="block break-words text-[15px] font-semibold">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-muted">
                          {nameOf(item.memberId)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {!days.length && <Empty title="Belum ada agenda mendatang" />}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)}>
        {selected && <AgendaDetail item={selected} who={nameOf(selected.memberId)} />}
      </Sheet>
    </section>
  );
}

function AgendaDetail({ item, who }: { item: AgendaItem; who: string }) {
  const date = parseDate(item.date);
  const [weekday] = dayLong(date).split(",");
  const endsLater = item.end && toISODate(item.end) !== item.date;
  const rows: [string, string][] = [
    ["Hari", weekday ?? ""],
    ["Tanggal", `${shortDate(date)} ${date.getFullYear()}`],
    ...(item.start && item.end
      ? [
          [
            "Jam",
            `${hhmm(item.start)} – ${endsLater ? `${shortDate(item.end)}, ` : ""}${hhmm(item.end)}`,
          ] as [string, string],
        ]
      : []),
    [
      "Keterangan",
      item.type === "task"
        ? `Tugas untuk ${who} · ${item.xp} XP`
        : item.note || "Tidak ada keterangan",
    ],
  ];
  return (
    <dl className="space-y-3">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-[11px] uppercase text-muted">{label}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap break-words text-[15px] font-semibold">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
