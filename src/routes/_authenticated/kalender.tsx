import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useVisibleClock } from "@/hooks/use-visible-clock";
import { homeQuery } from "@/lib/home.functions";
import { rp, dayLong, toISODate, hhmm } from "@/lib/format";
import {
  Avatar,
  Badge,
  Btn,
  Card,
  Chip,
  Field,
  Header,
  Screen,
  Sheet,
  TabBar,
  TextInput,
  Select,
} from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/kalender")({
  head: () => ({
    meta: [
      { title: "Kalender & Jadwal · Rumahku" },
      { name: "description", content: "Agenda acara, tugas, dan jadwal harian keluarga." },
      { property: "og:title", content: "Kalender & Jadwal · Rumahku" },
      { property: "og:description", content: "Agenda acara, tugas, dan jadwal harian keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => { await context.queryClient.ensureQueryData(homeQuery("calendar")); },
  component: KalenderPage,
});

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

// Rentang jam untuk timeline (06:00 sampai 22:00)
const TIMELINE_HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

function padZero(num: number): string {
  return String(num).padStart(2, "0");
}

function KalenderPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(homeQuery("calendar"));

  const todayStr = useMemo(() => toISODate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Waktu live untuk garis penanda waktu sekarang
  const currentTime = useVisibleClock(selectedDate === todayStr);

  // Navigasi bulan aktif
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Sheet Tambah & Edit
  const [sheetMode, setSheetMode] = useState<"none" | "event" | "task">("none");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Form Acara
  const [eventTitle, setEventTitle] = useState("");
  const [eventKind, setEventKind] = useState("Acara Keluarga");
  const [eventStartTime, setEventStartTime] = useState("07:00");
  const [eventEndTime, setEventEndTime] = useState("08:00");
  const [eventNote, setEventNote] = useState("");

  // Form Tugas
  const [taskTitle, setTaskTitle] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskXP, setTaskXP] = useState("10");

  if (!data) return null;
  const { events, tasks, bills, members, me } = data;

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  // Grid Kalender Bulanan
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const days = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${padZero(viewMonth + 1)}-${padZero(d)}`;
      days.push(dateStr);
    }
    return days;
  }, [viewYear, viewMonth]);

  // Titik penanda agenda pada tanggal di kalender
  const dateIndicators = useMemo(() => {
    const map: Record<string, { hasEvent: boolean; hasTask: boolean; hasBill: boolean }> = {};
    for (const e of events) {
      const d = e.start_at.slice(0, 10);
      if (!map[d]) map[d] = { hasEvent: false, hasTask: false, hasBill: false };
      map[d].hasEvent = true;
    }
    for (const t of tasks) {
      const d = t.due_date;
      if (!map[d]) map[d] = { hasEvent: false, hasTask: false, hasBill: false };
      map[d].hasTask = true;
    }
    for (const b of bills) {
      if (b.due_date) {
        const d = b.due_date;
        if (!map[d]) map[d] = { hasEvent: false, hasTask: false, hasBill: false };
        map[d].hasBill = true;
      }
    }
    return map;
  }, [events, tasks, bills]);

  // Agenda hari terpilih
  const dayEvents = useMemo(() => {
    return events.filter((e) => e.start_at.startsWith(selectedDate));
  }, [events, selectedDate]);

  const dayTasks = useMemo(() => {
    return tasks.filter((t) => t.due_date === selectedDate);
  }, [tasks, selectedDate]);

  const dayBills = useMemo(() => {
    return bills.filter((b) => b.due_date === selectedDate);
  }, [bills, selectedDate]);

  // Statistik progres selesai
  const completedTasksCount = dayTasks.filter((t) => t.status === "done").length;
  const completedBillsCount = dayBills.filter((b) => b.paid).length;
  const totalItemsCount = dayEvents.length + dayTasks.length + dayBills.length;
  const totalCompletedCount = completedTasksCount + completedBillsCount;
  const progressPercent = totalItemsCount > 0 ? Math.round((totalCompletedCount / totalItemsCount) * 100) : 0;

  // Pemetaan acara per slot jam (06.00 - 22.00)
  const eventsByHour = useMemo(() => {
    const map: Record<number, typeof dayEvents> = {};
    for (const hour of TIMELINE_HOURS) {
      map[hour] = [];
    }

    for (const ev of dayEvents) {
      const start = new Date(ev.start_at);
      const h = start.getHours();
      if (map[h]) {
        map[h].push(ev);
      } else if (h < 6) {
        map[6]?.push(ev);
      } else if (h > 22) {
        map[22]?.push(ev);
      }
    }
    return map;
  }, [dayEvents]);

  // Indikator posisi garis waktu realtime hari ini
  const isSelectedToday = selectedDate === todayStr;
  const currentHour = currentTime.getHours();
  const currentMinute = currentTime.getMinutes();
  const currentTimeLabel = `${padZero(currentHour)}.${padZero(currentMinute)}`;
  const showCurrentTimeLine = isSelectedToday && currentHour >= 6 && currentHour <= 22;
  const currentTimeOffsetMinutes = (currentHour - 6) * 60 + currentMinute;
  // Setiap 1 jam berjarak 80px (80px / 60 menit)
  const currentTimeTopPx = (currentTimeOffsetMinutes / 60) * 80;

  function prevMonth() {
    setViewDate(new Date(viewYear, viewMonth - 1, 1));
  }

  function nextMonth() {
    setViewDate(new Date(viewYear, viewMonth + 1, 1));
  }

  function goToday() {
    const now = new Date();
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(todayStr);
  }

  // Buka sheet edit acara
  function handleOpenEditEvent(ev: any) {
    setEditingEventId(ev.id);
    setEventTitle(ev.title || "");
    setEventKind(ev.kind || "Acara Keluarga");
    const s = new Date(ev.start_at);
    const e = new Date(ev.end_at);
    setEventStartTime(`${padZero(s.getHours())}:${padZero(s.getMinutes())}`);
    setEventEndTime(`${padZero(e.getHours())}:${padZero(e.getMinutes())}`);
    setEventNote(ev.note || "");
    setSheetMode("event");
  }

  // Hapus acara
  async function handleDeleteEvent(id: string) {
    if (!confirm("Hapus jadwal acara ini?")) return;
    try {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw error;
      toast.success("Acara berhasil dihapus.");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus acara.");
    }
  }

  // Hapus tugas
  async function handleDeleteTask(id: string) {
    if (!confirm("Hapus tugas ini?")) return;
    try {
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) throw error;
      toast.success("Tugas berhasil dihapus.");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus tugas.");
    }
  }

  // Simpan / Edit Acara
  async function handleSaveEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    setBusy(true);
    try {
      const startAt = `${selectedDate}T${eventStartTime}:00`;
      const endAt = `${selectedDate}T${eventEndTime}:00`;

      if (editingEventId) {
        const { error } = await supabase
          .from("events")
          .update({
            title: eventTitle.trim(),
            kind: eventKind,
            start_at: startAt,
            end_at: endAt,
            note: eventNote.trim(),
          })
          .eq("id", editingEventId);
        if (error) throw error;
        toast.success("Jadwal acara berhasil diperbarui!");
      } else {
        const { error } = await supabase.from("events").insert({
          family_id: me.family_id,
          created_by: me.id,
          title: eventTitle.trim(),
          kind: eventKind,
          start_at: startAt,
          end_at: endAt,
          note: eventNote.trim(),
        });
        if (error) throw error;
        toast.success("Agenda acara berhasil ditambahkan!");
      }

      setEditingEventId(null);
      setEventTitle("");
      setEventNote("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan acara.");
    } finally {
      setBusy(false);
    }
  }

  // Simpan Tugas Baru
  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("tasks").insert({
        family_id: me.family_id,
        assignee_id: taskAssignee || null,
        title: taskTitle.trim(),
        due_date: selectedDate,
        xp: Number(taskXP) || 10,
        status: "pending",
      });
      if (error) throw error;
      toast.success("Tugas rumah berhasil ditambahkan!");
      setTaskTitle("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan tugas.");
    } finally {
      setBusy(false);
    }
  }

  // Toggle status tugas
  async function toggleTaskStatus(taskId: string, currentStatus: string) {
    const nextStatus = currentStatus === "done" ? "pending" : "done";
    try {
      const { error } = await supabase
        .from("tasks")
        .update({
          status: nextStatus,
          done_at: nextStatus === "done" ? new Date().toISOString() : null,
        })
        .eq("id", taskId);
      if (error) throw error;
      toast.success(nextStatus === "done" ? "Tugas selesai! +XP" : "Tugas dibuka kembali.");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui status tugas.");
    }
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px] pb-28 relative">
      <Header title="Kalender & Agenda" />

      <Screen className="space-y-4 pt-2">
        {/* 1. Kartu Kalender Bulanan */}
        <Card className="bg-surface border border-line shadow-float p-4 space-y-3">
          {/* Navigasi Bulan */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-display font-semibold text-[17px] text-ink">
                {NAMA_BULAN[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={goToday}
                className="text-[11px] font-semibold text-terra bg-terra/10 px-2 py-0.5 rounded-full hover:bg-terra/20 transition-colors"
              >
                Hari ini
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Bulan sebelumnya"
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-sand text-ink text-[16px]"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Bulan berikutnya"
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-sand text-ink text-[16px]"
              >
                ›
              </button>
            </div>
          </div>

          {/* Baris Nama Hari */}
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted">
            {NAMA_HARI.map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>

          {/* Grid Tanggal */}
          <div className="grid grid-cols-7 gap-y-1 text-center text-[13px]">
            {calendarDays.map((dStr, idx) => {
              if (!dStr) return <div key={`empty-${idx}`} className="h-10" />;

              const dayNum = Number(dStr.slice(8, 10));
              const isSelected = dStr === selectedDate;
              const isToday = dStr === todayStr;
              const ind = dateIndicators[dStr];

              return (
                <button
                  key={dStr}
                  type="button"
                  onClick={() => setSelectedDate(dStr)}
                  className={`h-10 flex flex-col items-center justify-center rounded-2xl relative transition-all ${
                    isSelected
                      ? "bg-terra text-white font-bold shadow-sm"
                      : isToday
                      ? "bg-sand font-bold text-ink"
                      : "text-ink hover:bg-sand/40"
                  }`}
                >
                  <span>{dayNum}</span>
                  <div className="flex gap-0.5 mt-0.5 h-1 items-center">
                    {ind?.hasEvent && (
                      <span className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-terra"}`} />
                    )}
                    {ind?.hasTask && (
                      <span className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-sage"}`} />
                    )}
                    {ind?.hasBill && (
                      <span className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-muted"}`} />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* 2. Kartu Ringkasan Progres Agenda Hari Ini */}
        <div className="bg-sand/60 border border-line rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-terra/20 text-terra flex items-center justify-center text-[11px] font-bold">
                ✓
              </span>
              <span className="font-semibold text-[14px] text-ink">Agenda hari ini</span>
            </div>
            <span className="text-[12px] font-medium text-muted">
              {dayLong(new Date(selectedDate))}
            </span>
          </div>

          <div className="flex items-center justify-between text-[12px] text-muted pt-0.5">
            <span>Selesai {totalCompletedCount}/{totalItemsCount}</span>
            <span className="font-semibold text-ink">{progressPercent}%</span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-line/60 rounded-full overflow-hidden">
            <div
              className="h-full bg-terra transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* 3. Tampilan Garis Waktu Harian (Hourly Timeline) */}
        <div className="bg-surface border border-line rounded-2xl p-4 shadow-subtle relative overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-line/60 mb-2">
            <span className="font-display font-semibold text-[15px] text-ink">Jadwal Jam</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingEventId(null);
                  setEventTitle("");
                  setEventNote("");
                  setEventStartTime("09:00");
                  setEventEndTime("10:00");
                  setSheetMode("event");
                }}
                className="text-[11px] font-semibold text-terra bg-terra/10 px-2.5 py-1 rounded-full hover:bg-terra/20"
              >
                + Acara
              </button>
              <button
                type="button"
                onClick={() => {
                  setTaskAssignee(members[0]?.id || "");
                  setSheetMode("task");
                }}
                className="text-[11px] font-semibold text-sage bg-sand px-2.5 py-1 rounded-full hover:bg-sand/80"
              >
                + Tugas
              </button>
            </div>
          </div>

                    {/* Container Grid Timeline (Scrollable dengan batas jam 12 siang) */}
          <div className="mt-2 max-h-[256px] overflow-y-auto overscroll-contain pr-1 divide-y divide-line/40 border-t border-line/40 rounded-lg">
            {TIMELINE_HOURS.map((hour) => {
              const hourLabel = `${padZero(hour)}.00`;
              const eventsAtThisHour = eventsByHour[hour] || [];
              const hasEvents = eventsAtThisHour.length > 0;
              const isCurrentHour = isSelectedToday && hour === currentHour;

              return (
                <div
                  key={hour}
                  className={`flex group relative transition-all ${
                    hasEvents ? "min-h-[68px]" : "h-8"
                  }`}
                >
                  {/* Penanda Waktu Sekarang (Live) jika berada di jam ini */}
                  {isCurrentHour && (
                    <div
                      className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                      style={{
                        top: `${Math.max(4, Math.min(94, (currentMinute / 60) * 100))}%`,
                      }}
                    >
                      <div className="w-[50px] text-right pr-2">
                        <span className="text-[10px] font-bold text-terra bg-surface px-1 py-0.5 rounded shadow-xs border border-terra/20">
                          {currentTimeLabel}
                        </span>
                      </div>
                      <div className="w-2 h-2 rounded-full bg-terra -ml-1 border-2 border-white shadow-xs" />
                      <div className="flex-1 border-t-2 border-dashed border-terra ml-1" />
                    </div>
                  )}

                  {/* Kolom Jam & Dot Titik */}
                  <div
                    className={`w-[52px] pr-2.5 text-right flex items-center justify-end gap-1.5 shrink-0 ${
                      hasEvents ? "pt-2 self-start" : "h-8"
                    }`}
                  >
                    <span className="text-[11px] font-medium text-muted">
                      {hourLabel}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                        hasEvents
                          ? "bg-terra"
                          : "bg-transparent group-hover:bg-line"
                      }`}
                    />
                  </div>

                  {/* Area Konten Jadwal pada Jam Ini */}
                  <div
                    className={`flex-1 pl-2.5 border-l border-line/60 ${
                      hasEvents ? "py-1.5 space-y-2" : "h-8 flex items-center"
                    }`}
                  >
                    {hasEvents ? (
                      eventsAtThisHour.map((ev) => {
                        const start = new Date(ev.start_at);
                        const end = new Date(ev.end_at);
                        const creator = members.find((m) => m.id === ev.created_by);

                        return (
                          <div
                            key={ev.id}
                            className="bg-terra/10 border-l-4 border-terra rounded-xl p-2.5 shadow-xs space-y-1.5 transition-all hover:shadow-subtle"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-semibold text-[13px] text-ink leading-tight">
                                  {ev.title}
                                </h4>
                                <div className="flex items-center gap-1.5 text-[11px] text-muted mt-0.5">
                                  <span>
                                    {hhmm(start)} sampai {hhmm(end)}
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded bg-terra/20 text-terra font-semibold text-[10px]">
                                    Acara
                                  </span>
                                </div>
                              </div>

                              {/* Aksi Edit & Hapus */}
                              <div className="flex items-center gap-1.5 shrink-0 text-muted">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditEvent(ev)}
                                  className="p-1 hover:text-ink transition-colors"
                                  title="Edit Acara"
                                >
                                  ✎
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvent(ev.id)}
                                  className="p-1 hover:text-red-500 transition-colors"
                                  title="Hapus Acara"
                                >
                                  🗑
                                </button>
                              </div>
                            </div>

                            {/* Tag Assignee & Kategori */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {creator && (
                                <div className="flex items-center gap-1 bg-surface/80 border border-line px-2 py-0.5 rounded-full text-[10px] font-medium text-ink">
                                  <span className="w-3.5 h-3.5 rounded-full bg-terra text-white flex items-center justify-center text-[8px] font-bold">
                                    {creator.name.charAt(0).toUpperCase()}
                                  </span>
                                  <span>{creator.name}</span>
                                </div>
                              )}
                              <span className="bg-surface/80 border border-line px-2 py-0.5 rounded-full text-[10px] text-muted font-medium">
                                {ev.kind || "Acara Keluarga"}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. Agenda Lain Hari Ini Tanpa Jam Spesifik (Tugas & Tagihan) */}
        {(dayTasks.length > 0 || dayBills.length > 0) && (
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink">
                Agenda Lainnya Tanpa Jam ({dayTasks.length + dayBills.length})
              </span>
            </div>

            <div className="space-y-2">
              {/* Tugas Rumah */}
              {dayTasks.map((t) => {
                const assignee = members.find((m) => m.id === t.assignee_id);
                const isDone = t.status === "done";

                return (
                  <Card key={t.id} className="p-3 bg-surface border border-line flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleTaskStatus(t.id, t.status)}
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                          isDone ? "bg-sage border-sage text-white text-[11px]" : "border-line hover:border-sage"
                        }`}
                      >
                        {isDone ? "✓" : ""}
                      </button>
                      <div>
                        <div className={`text-[13px] font-semibold ${isDone ? "line-through text-muted" : "text-ink"}`}>
                          {t.title}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-muted">
                          {assignee && <span>👤 {assignee.name}</span>}
                          <span>+{t.xp} XP</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge tone={isDone ? "sage" : "ink"}>{isDone ? "Selesai" : "Tugas"}</Badge>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(t.id)}
                        className="text-muted hover:text-red-500 text-[12px] p-1"
                      >
                        🗑
                      </button>
                    </div>
                  </Card>
                );
              })}

              {/* Tagihan Hari Ini */}
              {dayBills.map((b) => (
                <Card key={b.id} className="p-3 bg-surface border border-line flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={b.paid ? "sage" : "terra"}>
                        {b.paid ? "Lunas" : "Tagihan"}
                      </Badge>
                      <span className="text-[11px] text-muted capitalize">{b.kind}</span>
                    </div>
                    <div className="font-semibold text-[13px] text-ink mt-0.5">{b.name}</div>
                  </div>
                  <span className="text-[13px] font-bold text-terra">{rp(b.amount)}</span>
                </Card>
              ))}
            </div>
          </div>
        )}
      </Screen>

      {/* Floating Action Button (+) */}
      <button
        type="button"
        onClick={() => {
          setEditingEventId(null);
          setEventTitle("");
          setEventNote("");
          setEventStartTime("08:00");
          setEventEndTime("09:00");
          setSheetMode("event");
        }}
        className="fixed bottom-20 right-5 max-w-[440px] w-12 h-12 rounded-full bg-terra text-white shadow-float flex items-center justify-center text-2xl active:scale-95 transition-transform z-30"
        aria-label="Tambah Agenda"
      >
        +
      </button>

      {/* Sheet Form Acara (Tambah / Edit) */}
      <Sheet
        open={sheetMode === "event"}
        onClose={() => {
          setSheetMode("none");
          setEditingEventId(null);
        }}
        title={editingEventId ? "Edit Jadwal Acara" : "Tambah Acara Baru"}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <Field label="Judul Acara">
            <TextInput
              required
              placeholder="Contoh: Sarapan keluarga, Kerja bakti"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
            />
          </Field>

          <Field label="Jenis Acara">
            <Select value={eventKind} onChange={(e) => setEventKind(e.target.value)}>
              <option value="Acara Keluarga">Acara Keluarga</option>
              <option value="Kesehatan">Kesehatan / Dokter</option>
              <option value="Sekolah / Edukasi">Sekolah / Edukasi</option>
              <option value="Liburan">Liburan / Olahraga</option>
              <option value="Lainnya">Lainnya</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Jam Mulai">
              <TextInput
                type="time"
                value={eventStartTime}
                onChange={(e) => setEventStartTime(e.target.value)}
              />
            </Field>
            <Field label="Jam Selesai">
              <TextInput
                type="time"
                value={eventEndTime}
                onChange={(e) => setEventEndTime(e.target.value)}
              />
            </Field>
          </div>

          <Field label="Catatan / Lokasi (opsional)">
            <TextInput
              placeholder="Contoh: Kolam Renang Komplek / Bawa baju ganti"
              value={eventNote}
              onChange={(e) => setEventNote(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : editingEventId ? "Simpan Perubahan" : "Tambah Acara"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Form Tugas */}
      <Sheet
        open={sheetMode === "task"}
        onClose={() => setSheetMode("none")}
        title="Tambah Tugas Rumah"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <Field label="Judul Tugas">
            <TextInput
              required
              placeholder="Contoh: Siram tanaman sore"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
            />
          </Field>

          <Field label="Tugaskan Kepada">
            <Select value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)}>
              <option value="">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.relation})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Perolehan XP">
            <TextInput
              type="number"
              value={taskXP}
              onChange={(e) => setTaskXP(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Simpan Tugas"}
          </Btn>
        </form>
      </Sheet>

    </div>
  );
}
