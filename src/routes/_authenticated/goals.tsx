import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import { rp, shortDate, toISODate } from "@/lib/format";
import {
  Badge,
  Btn,
  Card,
  Chip,
  Field,
  Header,
  ProgressBar,
  Screen,
  SectionTitle,
  Sheet,
  TabBar,
  TextInput,
  Select,
} from "@/components/app/ui";
import { Money } from "@/components/app/money";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({
    meta: [
      { title: "Goals & Arisan · Ruma" },
      { name: "description", content: "Target tabungan impian, dana darurat, dan arisan keluarga." },
      { property: "og:title", content: "Goals & Arisan · Ruma" },
      { property: "og:description", content: "Target tabungan impian, dana darurat, dan arisan keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(homeQuery("goals")); },
  component: GoalsPage,
});

function GoalsPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(homeQuery("goals"));

  // Tab: Target Tabungan vs Arisan Keluarga
  const [activeTab, setActiveTab] = useState<"goals" | "arisan">("goals");

  // Sheet states
  const [sheetMode, setSheetMode] = useState<"none" | "new_goal" | "deposit" | "new_arisan">("none");
  const [busy, setBusy] = useState(false);

  // Form Tambah Goal Baru
  const [goalName, setGoalName] = useState("");
  const [goalCategory, setGoalCategory] = useState("Liburan");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalInitialSaved, setGoalInitialSaved] = useState("");
  const [goalMonthly, setGoalMonthly] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalOwnerId, setGoalOwnerId] = useState("");

  // Form Setor Tabungan ke Goal Tertentu
  const [activeGoalId, setActiveGoalId] = useState<string | null>(null);
  const [depositAmount, setDepositAmount] = useState("");

  // Form Tambah Arisan Baru
  const [arisanName, setArisanName] = useState("");
  const [arisanAmount, setArisanAmount] = useState("");
  const [arisanPeriod, setArisanPeriod] = useState("Bulanan");
  const [arisanNextDate, setArisanNextDate] = useState(() => toISODate(new Date()));
  const [arisanParticipantsText, setArisanParticipantsText] = useState("");

  if (!data || !data.family || !data.me) {
    return (
      <div className="min-h-screen mx-auto overflow-x-hidden">
        <Header title="Goals & Arisan" />
        <Screen className="pt-8 text-center text-sm text-muted">Memuat data...</Screen>
      </div>
    );
  }

  const { goals, members, family, me } = data;

  // Query data Arisan
  const { data: arisanList = [] } = useQuery({
    queryKey: ["arisan", family.id],
    enabled: activeTab === "arisan",
    queryFn: async () => {
      const { data: res, error } = await supabase
        .from("arisan")
        .select("*")
        .eq("family_id", family.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return res ?? [];
    },
  });

  // Ringkasan Finansial Goals
  const totalTarget = useMemo(() => goals.reduce((sum, g) => sum + Number(g.target || 0), 0), [goals]);
  const totalSaved = useMemo(() => goals.reduce((sum, g) => sum + Number(g.saved || 0), 0), [goals]);
  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  // Simpan Target Tabungan Baru
  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalName.trim()) return;
    setBusy(true);
    try {
      const targetVal = Number(goalTarget.replace(/\D/g, "") || 0);
      const savedVal = Number(goalInitialSaved.replace(/\D/g, "") || 0);
      const monthlyVal = Number(goalMonthly.replace(/\D/g, "") || 0);

      const { error } = await supabase.from("goals").insert({
        family_id: family.id,
        name: goalName.trim(),
        category: goalCategory,
        target: targetVal,
        saved: savedVal,
        monthly: monthlyVal,
        deadline: goalDeadline || null,
        owner_member_id: goalOwnerId || me.id,
      });
      if (error) throw error;
      toast.success("Target tabungan baru berhasil dibuat!");
      setGoalName("");
      setGoalTarget("");
      setGoalInitialSaved("");
      setGoalMonthly("");
      setGoalDeadline("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat target tabungan.");
    } finally {
      setBusy(false);
    }
  }

  // Setor Saldo ke Goal
  async function handleDeposit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGoalId) return;
    setBusy(true);
    try {
      const targetGoal = goals.find((g) => g.id === activeGoalId);
      if (!targetGoal) throw new Error("Goal tidak ditemukan");

      const addVal = Number(depositAmount.replace(/\D/g, "") || 0);
      const newSaved = Number(targetGoal.saved || 0) + addVal;

      const { error } = await supabase
        .from("goals")
        .update({ saved: newSaved })
        .eq("id", activeGoalId);
      if (error) throw error;

      toast.success(`Setoran ${rp(addVal)} berhasil ditambahkan!`);
      setActiveGoalId(null);
      setDepositAmount("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambah tabungan.");
    } finally {
      setBusy(false);
    }
  }

  // Hapus Goal
  async function handleDeleteGoal(goalId: string) {
    if (!confirm("Apakah Anda yakin ingin menghapus target tabungan ini?")) return;
    try {
      const { error } = await supabase.from("goals").delete().eq("id", goalId);
      if (error) throw error;
      toast.success("Target tabungan berhasil dihapus.");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus goal.");
    }
  }

  // Simpan Arisan Baru
  async function handleCreateArisan(e: React.FormEvent) {
    e.preventDefault();
    if (!arisanName.trim()) return;
    setBusy(true);
    try {
      const participants = arisanParticipantsText
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);

      const { error } = await supabase.from("arisan").insert({
        family_id: family.id,
        name: arisanName.trim(),
        amount: Number(arisanAmount.replace(/\D/g, "") || 0),
        period: arisanPeriod,
        next_date: arisanNextDate || null,
        participants: participants.length > 0 ? participants : members.map((m) => m.name),
        received: 0,
      });
      if (error) throw error;
      toast.success("Grup arisan baru berhasil dibuat!");
      setArisanName("");
      setArisanAmount("");
      setArisanParticipantsText("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["arisan", family.id] });
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat arisan.");
    } finally {
      setBusy(false);
    }
  }

  // Catat Putaran Arisan Berikutnya
  async function handleNextArisanRound(arisanId: string, currentReceived: number, totalParticipants: number) {
    try {
      const nextReceived = currentReceived + 1;
      const { error } = await supabase
        .from("arisan")
        .update({ received: nextReceived })
        .eq("id", arisanId);
      if (error) throw error;
      toast.success(`Putaran ke-${nextReceived} dari ${totalParticipants} berhasil dicatat!`);
      qc.invalidateQueries({ queryKey: ["arisan", family.id] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui putaran arisan.");
    }
  }

  return (
    <div className="min-h-screen mx-auto">
      <Screen className="space-y-4">
        <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
          <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold text-ink leading-tight">Goals & Arisan</h1>
            <p className="text-[12px] text-muted truncate">Target tabungan impian & arisan keluarga</p>
          </div>
        </div>

        {/* Ringkasan Akumulasi Impian */}
        <Card className="bg-sand/40 border border-line p-4 space-y-3 shadow-float">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Total Tabungan Impian
              </span>
              <div className="text-[length:clamp(17px,6vw,22px)] sm:text-[28px] font-extrabold text-ink font-display mt-0.5">
                <Money value={totalSaved} />
              </div>
              <span className="text-[12px] text-muted">
                dari target total <Money value={totalTarget} />
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-terra/10 flex items-center justify-center text-terra font-extrabold text-[15px]">
              {overallPct}%
            </div>
          </div>

          <ProgressBar pct={overallPct} tone="terra" />
        </Card>

        {/* Tab Pilihan */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <Chip active={activeTab === "goals"} onClick={() => setActiveTab("goals")}>
            Target Tabungan ({goals.length})
          </Chip>
          <Chip active={activeTab === "arisan"} onClick={() => setActiveTab("arisan")}>
            Arisan Keluarga ({arisanList.length})
          </Chip>
        </div>

        {/* TAB 1: TARGET TABUNGAN (GOALS) */}
        {activeTab === "goals" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <SectionTitle>Daftar Impian Keluarga</SectionTitle>
              <button
                onClick={() => {
                  setGoalOwnerId(me.id);
                  setSheetMode("new_goal");
                }}
                className="text-[12px] font-semibold text-terra bg-sand/60 px-3 py-1 rounded-full active:opacity-75"
              >
                + Buat Target
              </button>
            </div>

            <div className="space-y-3">
              {goals.map((g) => {
                const targetVal = Number(g.target || 1);
                const savedVal = Number(g.saved || 0);
                const pct = Math.min(100, Math.round((savedVal / targetVal) * 100));
                const owner = members.find((m) => m.id === g.owner_member_id);

                return (
                  <Card key={g.id} className="p-4 bg-surface border border-line space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[15px] text-ink">{g.name}</span>
                          <Badge tone="terra">{g.category}</Badge>
                        </div>
                        <span className="text-[11px] text-muted block mt-0.5">
                          PIC: {owner?.name || "Keluarga"} {g.deadline ? `· Target ${shortDate(new Date(g.deadline))}` : ""}
                        </span>
                      </div>
                      <span className="text-[14px] font-bold text-terra">{pct}%</span>
                    </div>

                    <div className="space-y-1">
                      <ProgressBar pct={pct} tone="terra" />
                      <div className="flex justify-between text-[11px] font-medium text-muted pt-0.5">
                        <span className="text-ink font-semibold"><Money value={savedVal} /></span>
                        <span>Target <Money value={targetVal} /></span>
                      </div>
                    </div>

                    {g.monthly > 0 && (
                      <div className="text-[11px] text-muted bg-sand/30 px-2.5 py-1.5 rounded-xl flex items-center justify-between">
                        <span>Rekomendasi Setoran:</span>
                        <span className="font-semibold text-ink"><Money value={g.monthly} /> / bln</span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-line/60 flex items-center justify-between">
                      <button
                        onClick={() => handleDeleteGoal(g.id)}
                        className="text-[11px] text-muted hover:text-terra font-medium"
                      >
                        Hapus
                      </button>

                      <button
                        onClick={() => {
                          setActiveGoalId(g.id);
                          setDepositAmount("");
                          setSheetMode("deposit");
                        }}
                        className="text-[12px] font-semibold text-white bg-terra px-3 py-1 rounded-full shadow-sm active:scale-95 transition-transform"
                      >
                        + Setor Tabungan
                      </button>
                    </div>
                  </Card>
                );
              })}

              {goals.length === 0 && (
                <Card className="p-8 text-center text-muted text-[13px] bg-surface/60 border border-line">
                  Belum ada target tabungan impian. Mulai buat rencana tabungan untuk liburan, rumah, atau pendidikan!
                </Card>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ARISAN KELUARGA */}
        {activeTab === "arisan" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <SectionTitle>Grup Arisan</SectionTitle>
              <button
                onClick={() => setSheetMode("new_arisan")}
                className="text-[12px] font-semibold text-terra bg-sand/60 px-3 py-1 rounded-full active:opacity-75"
              >
                + Buat Arisan
              </button>
            </div>

            <div className="space-y-3">
              {arisanList.map((a) => {
                const totalParticipants = a.participants?.length || 1;
                const receivedCount = a.received || 0;
                const isFinished = receivedCount >= totalParticipants;

                return (
                  <Card key={a.id} className="p-4 bg-surface border border-line space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[15px] text-ink">{a.name}</span>
                          <Badge tone={isFinished ? "sage" : "ink"}>
                            {isFinished ? "Selesai" : a.period}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-muted block mt-0.5">
                          {a.next_date ? `Kocok berikutnya: ${shortDate(new Date(a.next_date))}` : "Jadwal fleksibel"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[14px] font-bold text-terra block"><Money value={a.amount} /></span>
                        <span className="text-[10px] text-muted">per putaran</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-medium text-muted">
                        <span>Putaran Diterima</span>
                        <span className="text-ink font-semibold">
                          {receivedCount} dari {totalParticipants} peserta
                        </span>
                      </div>
                      <ProgressBar
                        pct={(receivedCount / totalParticipants) * 100}
                        tone={isFinished ? "sage" : "terra"}
                      />
                    </div>

                    {/* Daftar Peserta */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-muted block">Peserta Arisan:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {a.participants?.map((p: string, idx: number) => {
                          const hasReceived = idx < receivedCount;
                          return (
                            <span
                              key={`${p}-${idx}`}
                              className={`text-[11px] px-2.5 py-0.5 rounded-full border ${
                                hasReceived
                                  ? "bg-sage/10 text-sage border-sage/30 font-medium"
                                  : "bg-surface text-ink border-line"
                              }`}
                            >
                              {hasReceived ? "✓ " : ""}{p}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {!isFinished && (
                      <div className="pt-2 border-t border-line/60 flex justify-end">
                        <button
                          onClick={() => handleNextArisanRound(a.id, receivedCount, totalParticipants)}
                          className="text-[12px] font-semibold text-ink bg-sand/60 px-3 py-1 rounded-full hover:bg-sand active:scale-95 transition-transform"
                        >
                          🎉 Catat Putaran Selesai (+1)
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}

              {arisanList.length === 0 && (
                <Card className="p-8 text-center text-muted text-[13px] bg-surface/60 border border-line">
                  Belum ada grup arisan keluarga. Buat arisan untuk mengelola giliran dan jadwal kocok keluarga secara transparan.
                </Card>
              )}
            </div>
          </div>
        )}
      </Screen>

      {/* Sheet Buat Target Baru */}
      <Sheet open={sheetMode === "new_goal"} onClose={() => setSheetMode("none")} title="Target Tabungan Baru">
        <form onSubmit={handleCreateGoal} className="space-y-4">
          <Field label="Nama Impian">
            <TextInput
              required
              placeholder="Contoh: Liburan, Mobil Baru"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
            />
          </Field>

          <Field label="Kategori">
            <Select value={goalCategory} onChange={(e) => setGoalCategory(e.target.value)}>
              <option value="Liburan">Liburan</option>
              <option value="Rumah & Properti">Rumah & Properti</option>
              <option value="Kendaraan">Kendaraan</option>
              <option value="Pendidikan">Pendidikan</option>
              <option value="Elektronik & Gadget">Elektronik & Gadget</option>
              <option value="Dana Darurat">Dana Darurat</option>
              <option value="Lainnya">Lainnya</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Target Nominal">
              <TextInput
                required
                type="number"
                placeholder="0"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
              />
            </Field>

            <Field label="Terkumpul Awal">
              <TextInput
                type="number"
                placeholder="0"
                value={goalInitialSaved}
                onChange={(e) => setGoalInitialSaved(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Rencana Setoran / Bln">
              <TextInput
                type="number"
                placeholder="0"
                value={goalMonthly}
                onChange={(e) => setGoalMonthly(e.target.value)}
              />
            </Field>

            <Field label="Target Selesai (Deadline)">
              <TextInput
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
              />
            </Field>
          </div>

          <Field label="Penanggung Jawab">
            <Select value={goalOwnerId} onChange={(e) => setGoalOwnerId(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.relation})
                </option>
              ))}
            </Select>
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Buat Target Tabungan"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Setor Tabungan */}
      <Sheet open={sheetMode === "deposit"} onClose={() => setSheetMode("none")} title="Setor Saldo Tabungan">
        <form onSubmit={handleDeposit} className="space-y-4">
          <Field label="Nominal Setoran">
            <TextInput
              required
              type="number"
              placeholder="0"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Simpan Setoran"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Buat Arisan Baru */}
      <Sheet open={sheetMode === "new_arisan"} onClose={() => setSheetMode("none")} title="Buat Grup Arisan">
        <form onSubmit={handleCreateArisan} className="space-y-4">
          <Field label="Nama Arisan">
            <TextInput
              required
              placeholder="Contoh: Arisan Keluarga Besar, Arisan Ibu-Ibu"
              value={arisanName}
              onChange={(e) => setArisanName(e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Nominal per Putaran">
              <TextInput
                required
                type="number"
                placeholder="0"
                value={arisanAmount}
                onChange={(e) => setArisanAmount(e.target.value)}
              />
            </Field>

            <Field label="Periode Kocok">
              <Select value={arisanPeriod} onChange={(e) => setArisanPeriod(e.target.value)}>
                <option value="Bulanan">Bulanan</option>
                <option value="Mingguan">Mingguan</option>
                <option value="2 Mingguan">2 Mingguan</option>
              </Select>
            </Field>
          </div>

          <Field label="Tanggal Putaran Pertama">
            <TextInput
              type="date"
              value={arisanNextDate}
              onChange={(e) => setArisanNextDate(e.target.value)}
            />
          </Field>

          <Field label="Daftar Peserta (Pisahkan dengan koma)">
            <TextInput
              placeholder="Contoh: Ayah, Ibu, Kakak, Tante"
              value={arisanParticipantsText}
              onChange={(e) => setArisanParticipantsText(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Buat Arisan"}
          </Btn>
        </form>
      </Sheet>

    </div>
  );
}
