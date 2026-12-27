import { Link } from "@tanstack/react-router";
import type { Reminder, Urgency } from "@/lib/reminders";
import { rpShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CATEGORY_ICONS } from "./category-icons";

const TONE: Record<Urgency, { dot: string; text: string }> = {
  late: { dot: "bg-[#FBE4DF] text-[#A8321F]", text: "text-[#A8321F]" },
  today: { dot: "bg-[#FCEFD3] text-[#805300]", text: "text-[#805300]" },
  soon: { dot: "bg-[#E0E9E0] text-[#3F5C43]", text: "text-[#3F5C43]" },
  wait: { dot: "bg-sand text-muted", text: "text-muted" },
};

/** Garis waktu pengingat: ikon = jenis, warna = tingkat mendesak. */
export function ReminderList({ items }: { items: Reminder[] }) {
  return (
    <ul>
      {items.map((r, i) => {
        const Icon = CATEGORY_ICONS[r.icon];
        const last = i === items.length - 1;
        return (
          <li key={r.id}>
            <Link to={r.to} className="flex gap-3.5">
              <span className="flex w-9 flex-col items-center">
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", TONE[r.level].dot)}>
                  <Icon size={17} aria-hidden="true" />
                </span>
                {!last && <span aria-hidden="true" className="w-px flex-1 bg-line" />}
              </span>
              <span className={cn("min-w-0 flex-1", !last && "pb-4")}>
                <span className="flex justify-between gap-3">
                  <span className="min-w-0 break-words text-[14px] font-semibold">{r.title}</span>
                  <span className={cn("shrink-0 text-[12px]", TONE[r.level].text)}>{r.when}</span>
                </span>
                <span className="block text-[12px] text-muted">{r.amount ? rpShort(r.amount) : r.label}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
