import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Empty, SectionTitle } from "@/components/app/ui";
import { useVisibleClock } from "@/hooks/use-visible-clock";
import { buildAgenda } from "@/lib/agenda";
import type { EventRow, Task } from "@/lib/data";
import { hhmm, parseDate, shortDate, toISODate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  events: EventRow[];
  tasks: Task[];
  members: { id: string; name: string }[];
  now: Date;
};

export function UpcomingAgenda({ events, tasks, members, now }: Props) {
  const today = toISODate(now);
  const [selected, setSelected] = useState(today);
  // Jam berjalan, supaya acara yang baru terlewat langsung diredupkan.
  const clock = useVisibleClock(true);
  const items = buildAgenda(events, tasks, today, 200).flatMap((d) => d.items);
  const nameOf = (id: string | null) =>
    (id ? members.find((m) => m.id === id)?.name : null) ?? "Semua";

  const strip = Array.from({ length: 5 }, (_, i) => {
    const date = parseDate(today);
    date.setDate(date.getDate() + i);
    return { iso: toISODate(date), date };
  });
  const active = strip.some((d) => d.iso === selected) ? selected : today;
  const dayItems = items.filter((i) => i.date === active);
  const next = items.find((i) => i.date > active && !i.closed);

  return (
    <section className="bg-surface rounded-[28px] p-5">
      <SectionTitle action="Lihat semua" to="/kalender">
        Agenda terdekat
      </SectionTitle>

      {!items.length ? (
        <Empty
          title="Belum ada agenda"
          text="Catat acara keluarga supaya semua ingat"
          action={
            <Link
              to="/kalender"
              className="rounded-full bg-terra px-4 py-2 text-[13px] font-semibold text-surface"
            >
              + Tambah acara
            </Link>
          }
        />
      ) : (
        <>
          {/* Kotak tanggal: hari, tanggal, bulan */}
          <div className="mt-3 grid grid-cols-5 gap-1.5">
            {strip.map(({ iso, date }) => (
              <button
                key={iso}
                type="button"
                aria-pressed={iso === active}
                onClick={() => setSelected(iso)}
                className={cn(
                  "flex min-w-0 flex-col items-center rounded-2xl py-2",
                  iso === active ? "bg-terra text-surface brightness-75" : "bg-sand text-ink",
                )}
              >
                <span className="text-[12px] leading-4">
                  {date.toLocaleDateString("id-ID", { weekday: "long" })}
                </span>
                <span className="text-[22px] font-medium leading-7">{date.getDate()}</span>
                <span className="text-[12px] leading-4">
                  {date.toLocaleDateString("id-ID", { month: "short" })}
                </span>
              </button>
            ))}
          </div>

          {dayItems.length ? (
            <ul className="mt-3 space-y-2">
              {dayItems.map((item) => {
                const passed = !!item.end && item.end.getTime() < clock.getTime();
                const dim = passed || !!item.closed;
                const task = item.type === "task" ? item.closed : null;
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "flex gap-2.5 rounded-2xl border border-line p-2.5",
                      dim && "bg-line/30 text-muted",
                    )}
                  >
                    <span className="w-[42px] shrink-0 text-[14px] font-semibold">
                      {item.start ? hhmm(item.start) : "Tugas"}
                    </span>
                    <div
                      className={cn(
                        "min-w-0 flex-1 break-words border-l-[3px] pl-2.5",
                        dim ? "border-muted/50" : "border-terra",
                      )}
                    >
                      <p className="text-[14px] leading-5">{item.title}</p>
                      <p className={cn("text-[12px] font-semibold", !dim && "text-terra")}>
                        {nameOf(item.memberId)}
                      </p>
                      {item.note.trim() && (
                        <p className="line-clamp-2 text-[12px] leading-[17px] text-muted">
                          {item.note.trim()}
                        </p>
                      )}
                    </div>
                    {task === "Selesai" && (
                      <span className="shrink-0 -rotate-12 self-center rounded-md border-2 border-sage p-[2px] text-sage">
                        <span className="block rounded-sm border border-sage px-1.5 text-[11px] font-bold uppercase leading-5 tracking-widest">
                          Selesai
                        </span>
                      </span>
                    )}
                    {task === "Dilewati" && (
                      <span className="shrink-0 self-center text-[11px] font-semibold">
                        Dilewati
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-3 rounded-2xl border border-dashed border-clay p-4 text-center">
              <p className="text-[14px]">
                Tidak ada acara {active === today ? "hari ini" : "di tanggal ini"}
              </p>
              {next && (
                <p className="text-[12px] text-muted">
                  Berikutnya: {shortDate(parseDate(next.date))}, {next.title}
                  {next.start ? ` ${hhmm(next.start)}` : ""}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
