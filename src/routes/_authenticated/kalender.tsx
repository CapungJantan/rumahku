import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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
  SectionTitle,
  Sheet,
  TabBar,
  TextInput,
  Select,
} from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/kalender")({
  head: () => ({
    meta: [
      { title: "Kalender · Rumahku" },
      { name: "description", content: "Agenda acara, tugas, dan tagihan keluarga." },
      { property: "og:title", content: "Kalender · Rumahku" },
      { property: "og:description", content: "Agenda acara, tugas, dan tagihan keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery()),
  component: KalenderPage,
});

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function KalenderPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(homeQuery());

  const todayStr = useMemo(() => toISODate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Navigasi bulan aktif
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Filter agenda
  const [filterType, setFilterType] = useState<"all" | "event" | "task" | "bill">("all");

  // Sheet Tambah
  const [sheetMode, setSheetMode] = useState<"none" | "event" | "task">("none");
  const [busy, setBusy] = useState(false);

  // Form Tambah Acara
  const [eventTitle, setEventTitle] = useState("");
  const [eventKind, setEventKind] = useState("Acara Keluarga");
  const [eventStartTime, setEventStartTime] = useState("09:00");
  const [eventEndTime, setEventEndTime] = useState("11:00");
  const [eventNote, setEventNote] = useState("");

  // Form Tambah Tugas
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

    // Padding hari di awal bulan
    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push(null);
    }
    // Hari dalam bulan
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push(dateStr);
    }
    return days;
  }, [viewYear, viewMonth]);

  // Pemetaan indikator agenda per tanggal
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

  // Agenda untuk tanggal yang dipilih
  const dayEvents = useMemo(() => {
    return events.filter((e) => e.start_at.startsWith(selectedDate));
  }, [events, selectedDate]);

  const dayTasks = useMemo(() => {
    return tasks.filter((t) => t.due_date === selectedDate);
  }, [tasks, selectedDate]);

  const dayBills = useMemo(() => {
    return bills.filter((b) => b.due_date === selectedDate);
  }, [bills, selectedDate]);

  const totalAgendaCount = dayEvents.length + dayTasks.length + dayBills.length;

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

  // Tandai tugas selesai/belum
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

  // Simpan Acara Baru
  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    setBusy(true);
    try {
      const startAt = `${selectedDate}T${eventStartTime}:00`;
      const endAt = `${selectedDate}T${eventEndTime}:00`;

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

  return (
    <div className="min-h-screen mx-auto max-w-[440px] pb-24">
      <Header title="Kalender & Agenda" />

      <Screen className="space-y-5 pt-2">
        {/* Kartu Kalender Bulanan */}
        <Card className="bg-surface border border-line shadow-float p-4 space-y-3">
          {/* Baris Navigasi Bulan */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-display font-semibold text-[17px] text-ink">
                {NAMA_BULAN[viewMonth]} {viewYear}
              </span>
              <button
                onClick={goToday}
                className="text-[11px] font-semibold text-terra bg-sand/60 px-2 py-0.5 rounded-full"
              >
                Hari ini
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={prevMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-sand text-ink text-[16px]"
              >
                ‹
              </button>
              <button
                onClick={nextMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-sand text-ink text-[16px]"
              >
                ›
              </button>
            </div>
          </div>

          {/* Nama Hari */}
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

                  {/* Dot Indikator Agenda */}
                  <div className="flex gap-0.5 mt-0.5 h-1 items-center">
                    {ind?.hasEvent && (
                      <span
                        className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-terra"}`}
                      />
                    )}
                    {ind?.hasTask && (
                      <span
                        className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-sage"}`}
                      />
                    )}
                    {ind?.hasBill && (
                      <span
                        className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-muted"}`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Pilihan Aksi Tambah & Filter */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[15px] text-ink">
              {dayLong(new Date(selectedDate))}
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => setSheetMode("event")}
                className="text-[12px] font-semibold text-terra bg-sand/60 px-2.5 py-1 rounded-full active:opacity-75"
              >
                + Acara
              </button>
              <button
                onClick={() => {
                  setTaskAssignee(members[0]?.id || "");
                  setSheetMode("task");
                }}
                className="text-[12px] font-semibold text-sage bg-sand/60 px-2.5 py-1 rounded-full active:opacity-75"
              >
                + Tugas
              </button>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <Chip active={filterType === "all"} onClick={() => setFilterType("all")}>
              Semua ({totalAgendaCount})
            </Chip>
            <Chip active={filterType === "event"} onClick={() => setFilterType("event")}>
              Acara ({dayEvents.length})
            </Chip>
            <Chip active={filterType === "task"} onClick={() => setFilterType("task")}>
              Tugas ({dayTasks.length})
            </Chip>
            <Chip active={filterType === "bill"} onClick={() => setFilterType("bill")}>
              Tagihan ({dayBills.length})
            </Chip>
          </div>
        </div>

        {/* Daftar Agenda Harian */}
        <div className="space-y-2.5">
          {/* 1. Acara Keluarga */}
          {(filterType === "all" || filterType === "event") &&
            dayEvents.map((e) => {
              const start = new Date(e.start_at);
              const end = new Date(e.end_at);
              return (
                <Card key={e.id} className="p-3.5 bg-surface border border-line space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Badge tone="terra">{e.kind || "Acara"}</Badge>
                    <span className="text-[11px] font-medium text-muted">
                      {hhmm(start)} – {hhmm(end)}
                    </span>
                  </div>
                  <div className="font-semibold text-[14px] text-ink">{e.title}</div>
                  {e.note && <div className="text-[12px] text-muted">{e.note}</div>}
                </Card>
              );
            })}

          {/* 2. Tugas Rumah */}
          {(filterType === "all" || filterType === "task") &&
            dayTasks.map((t) => {
              const assignee = members.find((m) => m.id === t.assignee_id);
              const isDone = t.status === "done";
              return (
                <Card key={t.id} className="p-3.5 bg-surface border border-line flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggleTaskStatus(t.id, t.status)}
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                        isDone ? "bg-sage border-sage text-white text-[12px]" : "border-line"
                      }`}
                    >
                      {isDone ? "✓" : ""}
                    </button>
                    <div>
                      <div className={`text-[13px] font-semibold ${isDone ? "line-through text-muted" : "text-ink"}`}>
                        {t.title}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-muted mt-0.5">
                        {assignee && <span>👤 {assignee.name}</span>}
                        <span>+{t.xp} XP</span>
                      </div>
                    </div>
                  </div>
                  <Badge tone={isDone ? "sage" : "ink"}>{isDone ? "Selesai" : "Pending"}</Badge>
                </Card>
              );
            })}

          {/* 3. Tagihan Jatuh Tempo */}
          {(filterType === "all" || filterType === "bill") &&
            dayBills.map((b) => (
              <Card key={b.id} className="p-3.5 bg-surface border border-line flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={b.paid ? "sage" : "terra"}>
                      {b.paid ? "Lunas" : "Jatuh Tempo"}
                    </Badge>
                    <span className="text-[11px] text-muted capitalize">{b.kind}</span>
                  </div>
                  <div className="font-semibold text-[14px] text-ink mt-1">{b.name}</div>
                </div>
                <div className="text-right">
                  <span className="text-[14px] font-bold text-terra">{rp(b.amount)}</span>
                </div>
              </Card>
            ))}

          {/* Keadaan Kosong */}
          {totalAgendaCount === 0 && (
            <Card className="p-8 text-center text-muted text-[13px] bg-surface/60 border border-line">
              Belum ada agenda, tugas, atau tagihan pada tanggal ini.
            </Card>
          )}
        </div>
      </Screen>

      {/* Sheet Tambah Acara Baru */}
      <Sheet open={sheetMode === "event"} onClose={() => setSheetMode("none")} title="Tambah Acara Baru">
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <Field label="Judul Acara">
            <TextInput
              required
              placeholder="Contoh: Rapat Keluarga, Liburan Akhir Pekan"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
            />
          </Field>

          <Field label="Jenis Acara">
            <Select value={eventKind} onChange={(e) => setEventKind(e.target.value)}>
              <option value="Acara Keluarga">Acara Keluarga</option>
              <option value="Kesehatan">Kesehatan / Dokter</option>
              <option value="Sekolah / Edukasi">Sekolah / Edukasi</option>
              <option value="Liburan">Liburan / Jalan-jalan</option>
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
              placeholder="Contoh: Di Rumah Nenek / Bawa bekal"
              value={eventNote}
              onChange={(e) => setEventNote(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Simpan Acara"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Tambah Tugas Baru */}
      <Sheet open={sheetMode === "task"} onClose={() => setSheetMode("none")} title="Tambah Tugas Rumah">
        <form onSubmit={handleCreateTask} className="space-y-4">
          <Field label="Judul Tugas">
            <TextInput
              required
              placeholder="Contoh: Siram tanaman sore, Rapikan mainan"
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

      <TabBar />
    </div>
  );
}
