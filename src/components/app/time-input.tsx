import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Btn, Sheet, TextInput } from "@/components/app/ui";
import { cn } from "@/lib/utils";

const ITEM = 40;
const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

function Wheel({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(Math.max(0, items.indexOf(value)));
  const touched = useRef(false);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = last.current * ITEM;
  }, []);

  function handleScroll() {
    const el = ref.current;
    if (!el) return;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM)));
    const next = items[i];
    if (i === last.current || next === undefined) return;
    last.current = i;
    // Getar hanya untuk geseran pengguna, bukan posisi awal.
    if (touched.current) navigator.vibrate?.(8);
    onChange(next);
  }

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      onScroll={handleScroll}
      onPointerDown={() => (touched.current = true)}
      className="h-[200px] flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain py-[80px] [scrollbar-width:none]"
    >
      {items.map((item, i) => (
        <button
          key={item}
          type="button"
          role="option"
          aria-selected={item === value}
          onClick={() => {
            touched.current = true;
            ref.current?.scrollTo({ top: i * ITEM, behavior: "smooth" });
          }}
          className={cn(
            "block h-10 w-full snap-center text-center",
            item === value ? "text-[22px] font-semibold text-ink" : "text-[16px] text-muted",
          )}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function WheelTimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState("00");
  const [minute, setMinute] = useState("00");

  function openWheel() {
    const [h, m] = value.split(":");
    setHour(h || "00");
    setMinute(m || "00");
    setOpen(true);
  }

  return (
    <>
      <button type="button" aria-label={label} onClick={openWheel} className="w-full text-right">
        {value || "--:--"}
      </button>
      {/* Portal supaya tombol di dalam sheet tidak ikut mengirim form induk */}
      {createPortal(
        <Sheet open={open} onClose={() => setOpen(false)} title={label}>
          <div className="relative flex gap-2">
            <div className="pointer-events-none absolute inset-x-0 top-[80px] h-10 rounded-full bg-clay/50" />
            {open && (
              <>
                <Wheel label="Jam" items={HOURS} value={hour} onChange={setHour} />
                <Wheel label="Menit" items={MINUTES} value={minute} onChange={setMinute} />
              </>
            )}
          </div>
          <Btn
            type="button"
            className="mt-4 w-full"
            onClick={() => {
              onChange(`${hour}:${minute}`);
              setOpen(false);
            }}
          >
            Pilih
          </Btn>
        </Sheet>,
        document.body,
      )}
    </>
  );
}

/** Android: roda gulir dengan getar. Perangkat lain: input jam bawaan. */
export function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [android, setAndroid] = useState(false);

  // Dicek setelah mount agar hasil render server dan klien sama.
  useEffect(() => setAndroid(/android/i.test(navigator.userAgent)), []);

  if (android) return <WheelTimeInput label={label} value={value} onChange={onChange} />;
  return <TextInput type="time" value={value} onChange={(e) => onChange(e.target.value)} />;
}
