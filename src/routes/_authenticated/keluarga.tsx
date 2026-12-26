import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import { rp, relDay } from "@/lib/format";
import { IconCopy, IconPlus } from "@/components/app/icons";
import {
  Avatar,
  Badge,
  Btn,
  Card,
  Field,
  Header,
  Screen,
  SectionTitle,
  Sheet,
  TabBar,
  TextInput,
  Select,
} from "@/components/app/ui";
import { Money } from "@/components/app/money";

export const Route = createFileRoute("/_authenticated/keluarga")({
  validateSearch: (search): { tab?: "requests" } => (search["tab"] === "requests" ? { tab: "requests" } : {}),
  head: () => ({
    meta: [
      { title: "Keluarga · Rumahku" },
      { name: "description", content: "Profil anggota keluarga, struktur silsilah, permohonan wishlist, dan jurnal cerita keluarga." },
      { property: "og:title", content: "Keluarga · Rumahku" },
      { property: "og:description", content: "Profil anggota keluarga, struktur silsilah, permohonan wishlist, dan jurnal cerita keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(homeQuery("family")); },
  component: KeluargaPage,
});

function KeluargaPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data } = useSuspenseQuery(homeQuery("family"));

  // Tab aktif
  const initialTab = Route.useSearch().tab;
  const [activeTab, setActiveTab] = useState<"anggota" | "requests" | "jurnal">(initialTab ?? "anggota");

  // Sheet states
  const [sheetMode, setSheetMode] = useState<"none" | "member" | "request" | "journal" | "parent">("none");
  const [editParent, setEditParent] = useState<{ id: string; name: string; relation: string; is_head: boolean; role: "parent" | "child"; } | null>(null);
  const [epRelation, setEpRelation] = useState("");
  const [epRole, setEpRole] = useState<"parent" | "child">("child");
  const [busy, setBusy] = useState(false);

  // Form Tambah Anggota
  const [mName, setMName] = useState("");
  const [mRelation, setMRelation] = useState("Anak");
  const [mRole, setMRole] = useState<"parent" | "child">("child");
  const [mBirthYear, setMBirthYear] = useState("");
  const [mIsPet, setMIsPet] = useState(false);

  // Form Tambah Permintaan / Wishlist
  const [reqTitle, setReqTitle] = useState("");
  const [reqCategory, setReqCategory] = useState("Kebutuhan Sekolah");
  const [reqAmount, setReqAmount] = useState("");
  const [reqReason, setReqReason] = useState("");

  // Form Tulis Jurnal
  const [journalBody, setJournalBody] = useState("");
  const [journalVisibility, setJournalVisibility] = useState<"Keluarga" | "Pribadi">("Keluarga");

  if (!data) return null;
  const { family, members, requests, tasks, me } = data;

  const isParent = me.role === "parent" || me.is_head;

  // Query data Jurnal Keluarga
  const { data: journals = [] } = useQuery({
    queryKey: ["journals", family.id],
    enabled: activeTab === "jurnal",
    queryFn: async () => {
      const { data: res, error } = await supabase
        .from("journals")
        .select("*")
        .eq("family_id", family.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return res ?? [];
    },
  });

  // Hitung XP akumulasi per anggota dari tugas selesai
  const memberXPMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of tasks) {
      if (t.status === "done" && t.assignee_id) {
        map[t.assignee_id] = (map[t.assignee_id] || 0) + (t.xp || 5);
      }
    }
    return map;
  }, [tasks]);

  // Klasifikasi anggota keluarga
  const parents = useMemo(() => members.filter((m) => m.role === "parent" || m.is_head), [members]);
  const children = useMemo(() => members.filter((m) => m.role === "child" && !m.is_pet), [members]);
  const others = useMemo(() => members.filter((m) => m.is_pet || (m.role !== "parent" && m.role !== "child")), [members]);

  // Salin Kode Undangan
  function handleCopyInviteCode() {
    navigator.clipboard.writeText(family.invite_code);
    toast.success(`Kode undangan ${family.invite_code} berhasil disalin!`);
  }

  // Simpan Anggota Baru
  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!mName.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("family_members").insert({
        family_id: family.id,
        name: mName.trim(),
        relation: mRelation,
        role: mRole,
        birth_year: mBirthYear ? Number(mBirthYear) : null,
        is_pet: mIsPet,
        is_head: false,
      });
      if (error) throw error;
      toast.success("Anggota keluarga baru berhasil didaftarkan!");
      setMName("");
      setMBirthYear("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambah anggota keluarga.");
    } finally {
      setBusy(false);
    }
  }

  function openParentEditor(m: { id: string; name: string; relation: string; is_head: boolean; role: string; }) {
    setEditParent({ ...m, role: m.role === "parent" ? "parent" : "child" });
    setEpRelation(m.relation);
    setEpRole(m.role === "parent" ? "parent" : "child");
    setSheetMode("parent");
  }

  async function handleSaveParent(e: React.FormEvent) {
    e.preventDefault();
  
    if (!editParent || !epRelation.trim()) return;
    if (!me.is_head || editParent.is_head) return;
  
    setBusy(true);
  
    try {
      const { data: rows, error } = await supabase
        .from("family_members")
        .update({
          relation: epRelation.trim(),
          role: epRole,
        })
        .eq("id", editParent.id)
        .eq("family_id", family.id)
        .eq("is_head", false)
        .select("id");
  
      if (error) throw error;
      if (!rows?.length) {
        throw new Error("Perubahan tidak diizinkan.");
      }
  
      toast.success("Posisi anggota keluarga berhasil diperbarui!");
  
      setSheetMode("none");
  
      await qc.invalidateQueries({ queryKey: ["beranda"] });
      await qc.invalidateQueries({ queryKey: ["family"] });
  
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan perubahan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTransferHead() {
    if (!editParent) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("transfer_family_head", { _member: editParent.id });
      if (error) throw error;
      toast.success(`${editParent.name} kini Kepala Keluarga.`);
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengalihkan kepala keluarga.");
    } finally {
      setBusy(false);
    }
  }
  async function handleQuickSwapHead() {
    const targetParent = parents.find((p) => !p.is_head);
    if (!targetParent) return;

    if (!confirm(`Tukar peran Kepala Keluarga ke ${targetParent.name}?`)) return;

    setBusy(true);
    try {
      const { error } = await supabase.rpc("transfer_family_head", { _member: targetParent.id });
      if (error) throw error;
      toast.success(`Kepala Keluarga kini dialihkan ke ${targetParent.name}.`);
      void qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengalihkan kepala keluarga.");
    } finally {
      setBusy(false);
    }
  }

  
  // Simpan Permintaan Baru
  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqTitle.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("requests").insert({
        family_id: family.id,
        member_id: me.id,
        title: reqTitle.trim(),
        category: reqCategory,
        amount: Number(reqAmount.replace(/\D/g, "") || 0),
        reason: reqReason.trim(),
        status: "pending",
      });
      if (error) throw error;
      toast.success("Permintaan wishlist berhasil dikirim!");
      setReqTitle("");
      setReqAmount("");
      setReqReason("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat permintaan.");
    } finally {
      setBusy(false);
    }
  }

  // Update Status Permintaan (Khusus Orang Tua)
  async function handleUpdateRequest(reqId: string, status: "approved" | "rejected") {
    try {
      const { error } = await supabase
        .from("requests")
        .update({ status, decided_by: me.name })
        .eq("id", reqId);
      if (error) throw error;
      toast.success(status === "approved" ? "Permintaan disetujui!" : "Permintaan ditolak.");
      qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memproses permintaan.");
    }
  }

  // Simpan Catatan Jurnal
  async function handleCreateJournal(e: React.FormEvent) {
    e.preventDefault();
    if (!journalBody.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("journals").insert({
        family_id: family.id,
        member_id: me.id,
        body: journalBody.trim(),
        visibility: journalVisibility,
      });
      if (error) throw error;
      toast.success("Cerita jurnal keluarga berhasil diposting!");
      setJournalBody("");
      setSheetMode("none");
      qc.invalidateQueries({ queryKey: ["journals", family.id] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan jurnal.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(memberId: string, memberName: string) {
    if (!confirm(`Keluarkan ${memberName} dari keluarga? Akun ini tidak akan lagi memiliki akses ke data keluarga.`)) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from("family_members")
        .delete()
        .eq("id", memberId)
        .eq("family_id", family.id);
      if (error) throw error;
      toast.success(`${memberName} berhasil dikeluarkan dari keluarga`);
      setSheetMode("none");
      await qc.invalidateQueries({ queryKey: ["family"] });
      await qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengeluarkan anggota");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteFamily() {
    const confirmName = prompt(`PERINGATAN: Seluruh data keuangan, dompet, dan agenda keluarga akan dihapus permanen.\n\nKetik "${family.name}" untuk konfirmasi:`);
    if (confirmName !== family.name) {
      if (confirmName !== null) toast.error("Nama keluarga tidak sesuai. Penghapusan dibatalkan.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase
        .from("families")
        .delete()
        .eq("id", family.id);
      if (error) throw error;
      toast.success("Keluarga berhasil dihapus");
      await qc.invalidateQueries();
      await router.navigate({ to: "/beranda", replace: true });
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus keluarga");
    } finally {
      setBusy(false);
    }
  }

  
  return (
    <div className="mx-auto max-w-[440px]">

      <Screen className="space-y-4 pt-2">
        {/* Banner Kartu Profil Keluarga */}
        <Card className="bg-sand/40 border border-line p-4 space-y-3 shadow-float">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Keluarga</span>
              <h2 className="text-[20px] font-bold text-ink font-display">{family.name}</h2>
              <p className="text-[12px] text-muted mt-0.5">
                {members.length} Anggota terdaftar
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-terra/10 flex items-center justify-center text-terra text-2xl">
              🏡
            </div>
          </div>

          <div className="pt-2 border-t border-line/60 flex items-center justify-start">
            <div className="text-[12px]">
              <span className="text-muted block text-[10px]">Kode Undangan</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-mono font-bold tracking-widest text-terra text-[14px]">
                  {family.invite_code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  aria-label="Salin Kode Undangan"
                  title="Salin Kode"
                  className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-sand/60 transition-colors active:scale-95"
                >
                  <IconCopy size={14} />
                </button>
              </div>
            </div>
          </div>
        </Card>

        {/* Tab Navigasi Halaman (gaya map berkas) */}
        <div>
        <div className="flex items-end gap-1">
          {(
            [
              ["anggota", "Anggota", members.length, "bg-clay/40"],
              ["requests", "Permintaan", requests.length, "bg-clay"],
              ["jurnal", "Jurnal", journals.length, "bg-sage/35"],
            ] as const
          ).map(([id, label, total, tone]) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`flex-1 min-w-0 rounded-t-[14px] text-[12px] whitespace-nowrap ${
                activeTab === id ? "h-12 bg-surface font-bold text-terra" : `h-11 font-semibold text-ink ${tone}`
              }`}
            >
              {label} <span className="font-bold text-[#1A4F9E]">{total}</span>
            </button>
          ))}
        </div>
        <div className="rounded-b-[20px] bg-surface px-3 py-4">

        {/* TAB 1: ANGGOTA & SILSILAH */}
        {activeTab === "anggota" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <SectionTitle>Struktur Anggota</SectionTitle>
              {isParent && (
                <button onClick={() => setSheetMode("member")} className="text-[12px] font-semibold text-terra bg-sand/60 px-3 py-1 rounded-full active:opacity-75"
              >
                + Tambah Anggota
                </button>
              )}
            </div>

            {/* Orang Tua / Kepala Keluarga */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted px-1">
                Orang Tua & Kepala Keluarga
              </span>

              <div className="grid grid-cols-1 gap-2">
                {parents.map((m) => (
                  <Card
                    key={m.id}
                    onClick={me.is_head && !m.is_head ? () => openParentEditor(m) : undefined}
                    className={`p-3.5 bg-surface border border-line flex items-center justify-between ${isParent && m.role === "parent" ? "cursor-pointer active:opacity-80" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={m.name} size={44} />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[14px] text-ink">{m.name}</span>
                          {m.is_head && <Badge tone="terra">Kepala Keluarga</Badge>}
                        </div>
                        <span className="text-[12px] text-muted block mt-0.5">
                          {m.relation} {m.birth_year ? `· Thn ${m.birth_year}` : ""}
                        </span>
                      </div>
                    </div>
                    {isParent && parents.length >= 2 && !m.is_head && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickSwapHead();
                        }}
                        className="w-8 h-8 rounded-full bg-sand/60 hover:bg-sand text-terra flex items-center justify-center transition-colors active:scale-95"
                        title={`Jadikan ${m.name} Kepala Keluarga`}
                        aria-label={`Jadikan ${m.name} Kepala Keluarga`}
                      >
                        <span className="text-[15px] font-bold leading-none">⇄</span>
                      </button>
                    )}
                  </Card>
                ))}
              </div>
            </div>

            {/* Anak & Generasi Penerus */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted px-1">
                Anak
              </span>
              <div className="grid grid-cols-1 gap-2">
                {children.map((m) => (
                  <Card
                      key={m.id}
                      onClick={
                        me.is_head
                          ? () => openParentEditor(m)
                          : undefined
                      }
                      className={`p-3.5 bg-surface border border-line flex items-center justify-between ${
                        me.is_head ? "cursor-pointer active:opacity-80" : ""
                      }`}
                    >
                    <div className="flex items-center gap-3">
                      <Avatar name={m.name} size={44} />
                      <div>
                        <span className="font-semibold text-[14px] text-ink">{m.name}</span>
                        <span className="text-[12px] text-muted block mt-0.5">
                          {m.relation} {m.birth_year ? `· Thn ${m.birth_year}` : ""}
                        </span>
                      </div>
                    </div>
                  </Card>
                ))}


                {children.length === 0 && (
                  <Card className="p-4 text-center text-muted text-[12px] bg-surface/50 border border-line">
                    Belum ada anak yang didaftarkan.
                  </Card>
                )}
              </div>
            </div>

            {/* Peliharaan atau Anggota Lainnya */}
            {others.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted px-1">
                  Peliharaan & Lainnya
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {others.map((m) => (
                    <Card key={m.id} className="p-3 bg-surface border border-line flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">🐾</span>
                        <div>
                          <span className="font-semibold text-[14px] text-ink">{m.name}</span>
                          <span className="text-[12px] text-muted block">{m.relation}</span>
                        </div>
                      </div>
                      <Badge tone="ink">Peliharaan</Badge>
                    </Card>
                  ))}
                </div>
              </div>
            )}
            {me.is_head && (
              <div className="pt-6 border-t border-line/60">
                <Card className="p-4 bg-terra/5 border border-terra/20 space-y-2">
                  <span className="text-[12px] font-bold text-terra uppercase tracking-wider block">Zona Bahaya</span>
                  <p className="text-[12px] text-muted">Menghapus keluarga akan melenyapkan seluruh data keuangan, dompet, dan agenda secara permanen.</p>
                  <Btn
                    variant="ghost"
                    disabled={busy}
                    className="w-full !text-terra border border-terra/40 !h-10 text-[13px] mt-2"
                    onClick={handleDeleteFamily}
                  >
                    Hapus Keluarga Ini
                  </Btn>
                </Card>
              </div>
            )}
          </div>
        )}
        
        {/* TAB 2: PERMINTAAN & WISHLIST */}
        {activeTab === "requests" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <SectionTitle>Permintaan Kebutuhan</SectionTitle>
              <button
                onClick={() => setSheetMode("request")}
                className="text-[12px] font-semibold text-terra bg-sand/60 px-3 py-1 rounded-full active:opacity-75"
              >
                + Buat Permintaan
              </button>
            </div>

            <div className="space-y-2">
              {requests.map((r) => {
                const requester = members.find((m) => m.id === r.member_id);
                return (
                  <Card key={r.id} className="p-3.5 bg-surface border border-line space-y-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[14px] font-semibold text-ink">{r.title}</span>
                          {/* Lencana status biru muda untuk Menunggu Persetujuan */}
                          {r.status === "pending" ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-[#8FC2EE]/25 text-[#1A4F7C] border border-[#8FC2EE]/40">
                              Menunggu Persetujuan
                            </span>
                          ) : r.status === "approved" ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-sage/15 text-sage">
                              Telah Disetujui
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-terra/10 text-terra">
                              Ditolak
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-muted block mt-0.5">
                          Dari: {requester?.name || "Anggota"} · {r.category}
                        </span>
                      </div>
                      <span className="font-bold text-[14px] text-terra"><Money value={r.amount} /></span>
                    </div>
              
                    {r.reason && (
                      <p className="text-[12px] text-ink/80 bg-sand/30 p-2 rounded-xl italic">
                        "{r.reason}"
                      </p>
                    )}
              
                    {/* Informasi alur untuk orang tua */}
                    {isParent && r.status === "pending" && (
                      <div className="pt-1.5 border-t border-line/40 text-[11px] text-muted flex items-center justify-between">
                        <span>Persetujuan usulan diproses di Wishlist</span>
                        <Link to="/wishlist" className="font-semibold text-terra hover:underline">
                          Buka Wishlist &rarr;
                        </Link>
                      </div>
                    )}
                  </Card>
                );
              })}

              {requests.length === 0 && (
                <Card className="p-8 text-center text-muted text-[13px] bg-surface/60 border border-line">
                  Belum ada permintaan wishlist dari anggota keluarga.
                </Card>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: JURNAL CERITA KELUARGA */}
        {activeTab === "jurnal" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <SectionTitle>Catatan & Momen Keluarga</SectionTitle>
              <button
                onClick={() => setSheetMode("journal")}
                className="text-[12px] font-semibold text-terra bg-sand/60 px-3 py-1 rounded-full active:opacity-75"
              >
                + Tulis Cerita
              </button>
            </div>

            <div className="space-y-2.5">
              {journals.map((j) => {
                const author = members.find((m) => m.id === j.member_id);
                return (
                  <Card key={j.id} className="p-4 bg-surface border border-line space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Avatar name={author?.name ?? null} size={32} />
                        <div>
                          <span className="font-semibold text-[13px] text-ink">
                            {author?.name || "Anggota"}
                          </span>
                          <span className="text-[11px] text-muted block">
                            {relDay(j.created_at.slice(0, 10))}
                          </span>
                        </div>
                      </div>
                      <Badge tone={j.visibility === "Keluarga" ? "terra" : "ink"}>
                        {j.visibility}
                      </Badge>
                    </div>

                    <p className="text-[13px] text-ink leading-relaxed whitespace-pre-wrap">
                      {j.body}
                    </p>
                  </Card>
                );
              })}

              {journals.length === 0 && (
                <Card className="p-8 text-center text-muted text-[13px] bg-surface/60 border border-line">
                  Belum ada jurnal keluarga. Bagikan momen atau pesan indah untuk keluarga hari ini!
                </Card>
              )}
            </div>
          </div>
        )}
        </div>
        </div>
      </Screen>

      {/* Sheet Tambah Anggota */}
      <Sheet open={sheetMode === "member"} onClose={() => setSheetMode("none")} title="Tambah Anggota Keluarga">
        <form onSubmit={handleAddMember} className="space-y-4">
          <Field label="Nama Lengkap">
            <TextInput
              required
              placeholder="Isi nama anggota"
              value={mName}
              onChange={(e) => setMName(e.target.value)}
            />
          </Field>

          <Field label="Hubungan / Relasi">
            <TextInput
              required
              placeholder="Contoh: Pasangan, Anak Pertama, Nenek"
              value={mRelation}
              onChange={(e) => setMRelation(e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Peran">
              <Select value={mRole} onChange={(e) => setMRole(e.target.value as any)}>
                <option value="child">Anak / Anggota</option>
                <option value="parent">Orang Tua / Wali</option>
              </Select>
            </Field>

            <Field label="Tahun Kelahiran">
              <TextInput
                type="number"
                placeholder="Contoh: 2012"
                value={mBirthYear}
                onChange={(e) => setMBirthYear(e.target.value)}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={mIsPet}
              onChange={(e) => setMIsPet(e.target.checked)}
              className="rounded border-line text-terra focus:ring-terra"
            />
            <span className="text-[13px] text-ink">Ini adalah hewan peliharaan keluarga</span>
          </label>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan…" : "Daftarkan Anggota"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Atur Anggota Keluarga */}
      <Sheet
        open={sheetMode === "parent"}
        onClose={() => setSheetMode("none")}
        title={`Atur ${editParent?.name ?? "Anggota"}`}
      >
        <form onSubmit={handleSaveParent} className="space-y-4">
      
          <Field label="Posisi Dalam Keluarga">
            <Select
              value={epRole}
              onChange={(e) =>
                setEpRole(e.target.value as "parent" | "child")
              }
            >
              <option value="parent">Orang Tua / Wali</option>
              <option value="child">Anak / Anggota</option>
            </Select>
          </Field>
      
          <Field label="Hubungan / Relasi">
            <TextInput
              required
              placeholder="Contoh: Ayah, Ibu, Anak Pertama"
              value={epRelation}
              onChange={(e) => setEpRelation(e.target.value)}
            />
          </Field>
      
          <Btn
            type="submit"
            disabled={busy}
            className="w-full"
          >
            {busy ? "Menyimpan…" : "Simpan Perubahan"}
          </Btn>
      
          {editParent && !editParent.is_head && (
            <Btn
              type="button"
              variant="secondary"
              disabled={busy}
              className="w-full"
              onClick={handleTransferHead}
            >
              Jadikan Kepala Keluarga
            </Btn>
          )}
      
          {me.is_head && editParent && !editParent.is_head && (
            <Btn
              type="button"
              variant="ghost"
              disabled={busy}
              className="w-full !text-terra border border-terra/30"
              onClick={() =>
                handleRemoveMember(editParent.id, editParent.name)
              }
            >
              Keluarkan Anggota dari Keluarga
            </Btn>
          )}
      
        </form>
      </Sheet>

      {/* Sheet Buat Permintaan Wishlist */}
      <Sheet open={sheetMode === "request"} onClose={() => setSheetMode("none")} title="Ajukan Permintaan / Wishlist">
        <form onSubmit={handleCreateRequest} className="space-y-4">
          <Field label="Nama Barang / Kebutuhan">
            <TextInput
              required
              placeholder="Contoh: Buku Pelajaran Baru, Sepatu Olahraga"
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
            />
          </Field>

          <Field label="Kategori">
            <Select value={reqCategory} onChange={(e) => setReqCategory(e.target.value)}>
              <option value="Kebutuhan Sekolah">Kebutuhan Sekolah</option>
              <option value="Kebutuhan Pribadi">Kebutuhan Pribadi</option>
              <option value="Hobi & Hiburan">Hobi & Hiburan</option>
              <option value="Kesehatan">Kesehatan</option>
              <option value="Lainnya">Lainnya</option>
            </Select>
          </Field>

          <Field label="Perkiraan Biaya (Rp)">
            <TextInput
              required
              type="number"
              placeholder="0"
              value={reqAmount}
              onChange={(e) => setReqAmount(e.target.value)}
            />
          </Field>

          <Field label="Alasan / Catatan">
            <TextInput
              placeholder="Contoh: Untuk ujian semester depan"
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
            />
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Mengirim Permintaan…" : "Kirim Permintaan"}
          </Btn>
        </form>
      </Sheet>

      {/* Sheet Tulis Cerita Jurnal */}
      <Sheet open={sheetMode === "journal"} onClose={() => setSheetMode("none")} title="Tulis Cerita Keluarga">
        <form onSubmit={handleCreateJournal} className="space-y-4">
          <Field label="Isi Cerita / Momen">
            <textarea
              required
              rows={4}
              placeholder="Tuliskan cerita bahagia, catatan berharga, atau ucapan hangat untuk keluarga..."
              value={journalBody}
              onChange={(e) => setJournalBody(e.target.value)}
              className="w-full rounded-2xl border border-line bg-surface p-3 text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-terra"
            />
          </Field>

          <Field label="Dapat Dibaca Oleh">
            <Select value={journalVisibility} onChange={(e) => setJournalVisibility(e.target.value as any)}>
              <option value="Keluarga">Seluruh Keluarga</option>
              <option value="Pribadi">Hanya Saya (Pribadi)</option>
            </Select>
          </Field>

          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "Menyimpan Cerita…" : "Bagikan Cerita"}
          </Btn>
        </form>
      </Sheet>

    </div>
  );
}
