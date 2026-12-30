import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Empty, SectionTitle } from "@/components/app/ui";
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
  const next = items.find((i) => i.date > active);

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
          {/* Kotak tanggal seperti sel kalender di laman Laporan */}
          <div className="mt-3 grid grid-cols-5 gap-0.5">
            {strip.map(({ iso, date }) => {
              const count = items.filter((i) => i.date === iso).length;
              return (
                <div key={iso} className="min-w-0 text-center">
                  <span className="block pb-1 text-[12px] text-muted">
                    {date.toLocaleDateString("id-ID", { weekday: "short" })}
                  </span>
                  <button
                    type="button"
                    aria-pressed={iso === active}
                    aria-label={`${shortDate(date)}, ${count} agenda`}
                    onClick={() => setSelected(iso)}
                    className={cn(
                      "flex h-[48px] w-full flex-col items-center justify-center rounded-[4px]",
                      iso === today ? "bg-terra text-surface" : "bg-sand text-ink",
                      iso === active && "ring-2 ring-inset ring-ink",
                    )}
                  >
                    <span className="text-[13px] font-medium">{date.getDate()}</span>
                    {count > 0 && (
                      <span className="whitespace-nowrap text-[9px] font-semibold leading-tight">
                        {count} agenda
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {dayItems.length ? (
            <ul className="mt-3 space-y-2">
              {dayItems.slice(0, 3).map((item) => (
                <li key={item.id} className="flex gap-2.5 rounded-2xl border border-line p-2.5">
                  <span className="w-[42px] shrink-0 text-[14px] font-semibold">
                    {item.start ? hhmm(item.start) : "Tugas"}
                  </span>
                  <div className="min-w-0 flex-1 break-words border-l-[3px] border-terra pl-2.5">
                    <p className="text-[14px] leading-5">{item.title}</p>
                    <p className="text-[12px] font-semibold text-terra">{nameOf(item.memberId)}</p>
                    {item.note.trim() && (
                      <p className="line-clamp-2 text-[12px] leading-[17px] text-muted">
                        {item.note.trim()}
                      </p>
                    )}
                  </div>
                </li>
              ))}
              {dayItems.length > 3 && (
                <li className="text-center text-[12px] text-muted">
                  +{dayItems.length - 3} lainnya
                </li>
              )}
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
