import { Link } from "@tanstack/react-router";
import { Empty, SectionTitle } from "@/components/app/ui";
import type { EventRow } from "@/lib/data";

const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

export function UpcomingAgenda({ events, members, now }: { events: EventRow[]; members: { id: string; name: string }[]; now: Date }) {
  return (
    <section className="bg-surface rounded-[28px] p-5">
      <SectionTitle action="Kalender ›" to="/kalender">Agenda terdekat</SectionTitle>
      <div className="mt-3">
        {events.map((e) => {
          const start = new Date(e.start_at);
          const days = dayNumber(start) - dayNumber(now);
          const isToday = days === 0;
          const when = isToday ? "Hari ini" : days === 1 ? "Besok" : `${days} hari lagi`;
          const time = start.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
          const who = e.member_id ? members.find((m) => m.id === e.member_id)?.name : "Semua";
          return (
            <div key={e.id} className="border-b border-line last:border-0">
              <Link to="/kalender" className={`flex items-center gap-3 p-2.5 my-1 rounded-[20px] ${isToday ? "bg-terra/10" : ""}`}>
                <span className={`w-12 h-12 shrink-0 rounded-[14px] grid place-content-center text-center ${isToday ? "bg-terra text-surface" : "bg-sand text-ink"}`}>
                  <span className="text-[17px] font-semibold leading-none">{start.getDate()}</span>
                  <span className="text-[10px] mt-1 opacity-75">{start.toLocaleDateString("id-ID", { month: "short" })}</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold break-words">{e.title}</span>
                  <span className="block text-[11px] text-muted mt-1">{[when, time, who].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </div>
          );
        })}
        {!events.length && <Empty title="Belum ada agenda mendatang" />}
      </div>
    </section>
  );
}
