import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryErrorResetBoundary, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Bell, ChevronRight, CalendarDays, CircleCheck, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Header, Mark, Ring, Screen, SectionTitle, Sheet } from "@/components/app/ui";
import { Weather } from "@/components/app/weather";
import { FamilyStart } from "@/components/app/family-start";
import { homeQuery } from "@/lib/home.functions";
import { homeSummary } from "@/lib/home";
import { dayLong, greeting, parseDate, rp, rpShort, shortDate, toISODate } from "@/lib/format";
import { goalPct } from "@/lib/finance";
import { WalletCarousel } from "@/components/app/wallet-carousel";
import { MemberApproval } from "@/components/app/member-approval";
import { IconIncome, IconExpense, IconTransfer, IconCalendar } from "@/components/app/icons";

export function MiniDragonflyLoading() {
  return (
    <div
      className="min-h-[75vh] flex flex-col items-center justify-center select-none"
      aria-busy="true"
      aria-label="Memuat beranda"
    >
      <div className="relative flex items-center justify-center w-12 h-12">
        <svg
          viewBox="0 0 36 36"
          className="w-7 h-7 overflow-visible text-terra animate-[bounce_2s_ease-in-out_infinite]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <style>{`
              @keyframes flutterLeft {
                0%, 100% { transform: rotate(0deg) scaleY(1); }
                50% { transform: rotate(-8deg) scaleY(0.7); }
              }
              @keyframes flutterRight {
                0%, 100% { transform: rotate(0deg) scaleY(1); }
                50% { transform: rotate(8deg) scaleY(0.7); }
              }
              .wing-l {
                transform-origin: 18px 14px;
                animation: flutterLeft 0.35s ease-in-out infinite;
              }
              .wing-r {
                transform-origin: 18px 14px;
                animation: flutterRight 0.35s ease-in-out infinite;
              }
            `}</style>
          </defs>

          {/* Sayap Kiri (Transparan Tipis) */}
          <g className="wing-l">
            <ellipse cx="10" cy="12" rx="7" ry="2.2" transform="rotate(-15 10 12)" className="fill-terra/30 stroke-terra/60" strokeWidth="0.8" />
            <ellipse cx="11" cy="16" rx="6" ry="1.8" transform="rotate(-5 11 16)" className="fill-terra/20 stroke-terra/50" strokeWidth="0.8" />
          </g>

          {/* Sayap Kanan (Transparan Tipis) */}
          <g className="wing-r">
            <ellipse cx="26" cy="12" rx="7" ry="2.2" transform="rotate(15 26 12)" className="fill-terra/30 stroke-terra/60" strokeWidth="0.8" />
            <ellipse cx="25" cy="16" rx="6" ry="1.8" transform="rotate(5 25 16)" className="fill-terra/20 stroke-terra/50" strokeWidth="0.8" />
          </g>

          {/* Badan Ramping Capung */}
          <ellipse cx="18" cy="14" rx="2" ry="3.5" className="fill-terra" />
          {/* Ekor Beruas Panjang */}
          <path d="M 18 17 L 18 29" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          {/* Kepala Bulat Mini */}
          <circle cx="18" cy="9.5" r="2.2" className="fill-terra" />
          {/* Mata Kecil */}
          <circle cx="16.8" cy="8.8" r="0.7" className="fill-sand" />
          <circle cx="19.2" cy="8.8" r="0.7" className="fill-sand" />
        </svg>
      </div>
      <span className="text-[11px] text-muted tracking-wider mt-1 opacity-75">
        Memuat…
      </span>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/beranda")({
  loader: ({ context }) => { void context.queryClient.prefetchQuery(homeQuery()); },
  head: () => ({ meta: [{ title: "Beranda · Rumahku" }, { name: "description", content: "Cuaca lokal, pengingat keluarga, goals, saldo dompet, dan transaksi terbaru di Rumahku." }, { property: "og:title", content: "Beranda · Rumahku" }, { property: "og:description", content: "Ringkasan keuangan dan agenda keluarga hari ini." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  pendingComponent: MiniDragonflyLoading,
  errorComponent: HomeError,
  notFoundComponent: () => <Empty title="Beranda tidak ditemukan" />,
  component: Page,
});

function HomeError() {
  const router = useRouter();
  const { reset } = useQueryErrorResetBoundary();
  return <div className="mx-auto max-w-[440px] p-5"><Header title="Beranda" /><Empty title="Beranda belum bisa dimuat" text="Periksa koneksi dan coba lagi." action={<Btn onClick={() => { reset(); void router.invalidate(); }}><RefreshCw size={16} />Coba lagi</Btn>} /></div>;
}

function Page() {
  const { data, isFetching, isRefetchError, refetch } = useSuspenseQuery(homeQuery());
  const [panel, setPanel] = useState<"none" | "alerts" | "profile">("none");
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const now = new Date();
  const today = toISODate(now);
  if (!data) return <div className="mx-auto max-w-[440px]"><Screen><FamilyStart /></Screen></div>;
    if (data.me.relation?.startsWith("PENDING:")) {
      return (
        <div className="min-h-screen mx-auto max-w-[440px]">
          <Screen className="pt-10 text-center space-y-4">
            <div className="bg-surface rounded-[28px] p-6 space-y-4">
              <h2 className="font-display font-semibold text-[24px] leading-tight">
                Menunggu Persetujuan
              </h2>
              <p className="text-[13px] text-muted">
                Halo <strong>{data.me.name}</strong>, permintaanmu bergabung ke{" "}
                <strong>{data.family.name}</strong> sudah terkirim. Tunggu kepala
                keluarga menyetujui dan mengatur posisimu ya!
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <Btn className="w-full" onClick={() => refetch()}>
                  <RefreshCw size={16} />
                  Cek Status Persetujuan
                </Btn>
                <Btn
                  variant="ghost"
                  className="w-full text-terra"
                  onClick={signOut}
                >
                  <LogOut size={16} />
                  Keluar Akun
                </Btn>
              </div>
            </div>
          </Screen>
        </div>
      );
    }
  
  const summary = homeSummary(data.wallets, data.transactions, data.goals, data.bills, data.tasks, data.events, today);
  const reminders = [
    ...summary.dueBills.map((b) => ({ id: b.id, title: b.name, detail: `${rp(b.amount)} · ${b.due_date ? shortDate(parseDate(b.due_date)) : ""}`, to: "/keuangan", overdue: false })),
    ...summary.overdueBills.map((b) => ({ id: b.id, title: `Terlewat: ${b.name}`, detail: `${rp(b.amount)} · ${b.due_date ? shortDate(parseDate(b.due_date)) : ""}`, to: "/keuangan", overdue: true })),
    ...summary.dueTasks.map((t) => ({ id: t.id, title: t.title, detail: `Tugas · ${shortDate(parseDate(t.due_date))}`, to: "/keluarga", overdue: t.due_date < today })),
    ...data.requests.map((r) => ({ id: r.id, title: r.title, detail: `Menunggu persetujuan · ${rp(r.amount)}`, to: "/keluarga", overdue: false })),
  ];
  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) { setBusy(false); toast.error("Belum bisa keluar. Coba lagi."); return; }
    setPanel("none"); setConfirmOut(false); setBusy(false);
    await router.navigate({ to: "/", replace: true });
  }
    return (
    <div className="min-h-screen mx-auto max-w-[440px]">

      {/* Sambutan & Cuaca mengalir di bawah header */}
      <section className="bg-terra text-surface rounded-b-[32px] px-5 pt-1 pb-6">
        <div className="min-w-0">
          <p className="text-[12px] opacity-80">{greeting(now.getHours())}</p>
          <h1 className="font-display font-semibold text-[30px] leading-tight break-words">{data.me.name}</h1>
          <p className="text-[11px] opacity-75 mt-1">{dayLong(now)}</p>
        </div>
        <div className="mt-5 rounded-[22px] bg-surface/15 border border-surface/20 grid grid-cols-2 p-4 gap-4">
          <Weather />
          <Link to="/goals" className="border-l border-surface/20 pl-4 min-w-0">
            <p className="text-[10px] uppercase opacity-75">Goals</p>
            <p className="text-[25px] mt-1">{summary.goalProgress}% <span className="text-[10px] opacity-75">tercapai</span></p>
            <p className="text-[11px] opacity-85 mt-1">{summary.activeGoals.length} aktif · {summary.completedGoals} selesai</p>
          </Link>
        </div>
      </section>

      <Screen className="pt-4">
        {data.me.is_head && <MemberApproval members={data.members} />}
        {isRefetchError && <div role="alert" className="text-[12px] text-terra">Pembaruan gagal. Data terakhir ditampilkan. <Btn variant="ghost" className="!h-8 !px-2 !text-[12px]" onClick={() => refetch()}>Coba lagi</Btn></div>}
        <section className="bg-surface rounded-[28px] p-5"><SectionTitle action="Lihat semua" onClick={() => setPanel("alerts")}>Hari Ini</SectionTitle><div className="mt-3 space-y-2">
          {summary.dueBills.length > 0 && <Link to="/keuangan" className="block bg-sand rounded-r-xl border-l-2 border-terra p-3 text-[12px]">{summary.dueBills.length} kewajiban jatuh tempo minggu ini</Link>}
          {data.requests.length > 0 && <Link to="/keluarga" className="block bg-sand rounded-r-xl border-l-2 border-terra p-3 text-[12px]">{data.requests.length} pengajuan menunggu persetujuan</Link>}
          {summary.dueTasks.length > 0 && <Link to="/keluarga" className="block bg-sand rounded-r-xl border-l-2 border-terra p-3 text-[12px]">{summary.dueTasks.length} tugas jatuh tempo</Link>}
          {summary.overdueBills.slice(0, 2).map((b) => <Link key={b.id} to="/keuangan" className="block bg-terra/10 rounded-r-xl border-l-2 border-terra p-3 text-terra text-[12px]">Terlewat: {b.name}</Link>)}
          {!reminders.length && <p className="text-muted text-[13px] flex items-center gap-2 py-2"><CircleCheck size={18} className="text-sage" />Tidak ada pengingat hari ini.</p>}
        </div></section>
        <section className="bg-surface rounded-[28px] p-5"><p className="text-[11px] text-muted uppercase">Goal Terdekat</p><div className="space-y-2 mt-3">{summary.activeGoals.slice(0, 3).map((g) => <Link key={g.id} to="/goals" className="flex items-center gap-3 rounded-2xl bg-sand p-3"><Ring pct={goalPct(g.saved, g.target)} size={42}><span className="text-[10px] font-bold">{goalPct(g.saved, g.target)}%</span></Ring><div className="min-w-0"><p className="text-[12px] font-semibold break-words">{g.name}</p><p className="text-[11px] text-muted mt-1">kurang {rpShort(Math.max(0, g.target - g.saved))}</p></div></Link>)}{!summary.activeGoals.length && <Empty title={data.goals.length ? "Semua goal tercapai" : "Belum ada goal"} action={<Link to="/goals" className="text-terra text-sm">Lihat Goals →</Link>} />}</div></section>
        <section className="space-y-3 pt-2"><SectionTitle action="Keuangan ›" to="/keuangan">Board Keuangan</SectionTitle><div className="flex items-end justify-between gap-2"><div><p className="text-muted text-[10px] uppercase">Saldo Dompet</p><p className="font-display text-[30px] break-all">{rp(summary.balance)}</p></div><p className="text-muted text-[11px] pb-1">{data.wallets.length} dompet</p></div>
          <WalletCarousel wallets={summary.balances} />
          <div className="grid grid-cols-2 gap-3"><div className="bg-surface rounded-[22px] p-4 min-w-0"><p className="text-muted text-[11px]">Keluar Bln Ini</p><p className="text-terra font-display text-[22px] mt-1 break-all">{rpShort(summary.expense)}</p><p className="text-muted text-[11px] mt-1">masuk {rpShort(summary.income)}</p></div><Link to="/kalender" className="bg-surface rounded-[22px] p-4"><p className="text-muted text-[11px]">Agenda 7 Hari</p><p className="font-display text-[22px] mt-1">{summary.upcomingEvents.length} <ArrowUpRight size={16} className="inline text-terra" /></p><p className="text-muted text-[11px] mt-1">agenda mendatang</p></Link></div>
        </section>
        <section className="bg-surface rounded-[28px] p-5"><SectionTitle>Agenda Terdekat</SectionTitle>{summary.upcomingEvents.slice(0, 3).map((e) => <Link key={e.id} to="/kalender" className="flex items-start gap-3 py-3 border-b border-line last:border-0"><CalendarDays size={18} className="text-terra mt-1 shrink-0" /><div><p className="text-[13px] font-semibold break-words">{e.title}</p><p className="text-[11px] text-muted mt-1">{shortDate(new Date(e.start_at))} · {new Date(e.start_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</p></div></Link>)}{!summary.upcomingEvents.length && <Empty title="Belum ada agenda mendatang" />}</section>
        <section className="bg-surface rounded-[28px] p-5"><SectionTitle action="Lihat semua" to="/keuangan">Transaksi Terbaru</SectionTitle>{summary.recent.map((t) => { const Icon = t.type === "income" ? IconIncome : t.type === "transfer" ? IconTransfer : IconExpense; return <Link key={t.id} to="/keuangan" className="flex items-center gap-2.5 py-3 border-b border-line last:border-0"><span className="w-9 h-9 shrink-0 rounded-full bg-sand text-terra grid place-items-center"><Icon size={16} /></span><div className="flex-1 min-w-0"><p className="text-[12px] font-semibold break-words">{t.note || (t.type === "income" ? "Pemasukan" : t.type === "transfer" ? "Transfer" : "Pengeluaran")}</p><p className="text-muted text-[10px] mt-1 break-words">{shortDate(parseDate(t.date))} · {data.wallets.find((w) => w.id === t.wallet_id)?.name ?? "Dompet"}</p></div><span className={`text-[12px] font-semibold shrink-0 ${t.type === "income" ? "text-sage" : "text-ink"}`}>{t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}{rpShort(t.amount)}</span></Link>; })}{!summary.recent.length && <Empty title="Belum ada transaksi" />}</section>
        
      </Screen>
      <Sheet open={panel === "alerts"} onClose={() => setPanel("none")} title="Pengingat">{reminders.length ? reminders.map((r) => <Link key={r.id} to={r.to} className="block py-4 border-b border-line last:border-0"><p className={`text-sm font-semibold break-words ${r.overdue ? "text-terra" : "text-ink"}`}>{r.title}</p><p className="text-muted text-[12px] mt-1">{r.detail}</p></Link>) : <Empty title="Tidak ada pengingat" />}</Sheet>
      <Sheet open={panel === "profile"} onClose={() => { setPanel("none"); setConfirmOut(false); }} title="Profil">
        <div className="space-y-3 pb-2">
          <div className="flex items-center gap-3 bg-sand rounded-[22px] p-4"><Avatar name={data.me.name} size={52} /><div className="min-w-0"><p className="font-semibold text-[15px] break-words">{data.me.name}</p><p className="text-muted text-[12px] mt-0.5 break-words">{data.me.relation || "Anggota keluarga"}</p></div></div>
          <Btn variant="secondary" className="w-full !justify-start !px-4" onClick={() => { setConfirmOut(false); setPanel("alerts"); }}><Bell size={18} /><span className="flex-1 text-left">Notifikasi</span><span className="text-[12px] text-muted">{reminders.length}</span><ChevronRight size={16} /></Btn>
          <div className="bg-surface border border-line rounded-[22px]"><div className="p-4"><p className="text-muted text-[11px] uppercase">Keluarga</p><p className="text-[14px] font-semibold mt-1 break-words">{data.family.name}</p></div><div className="p-4 border-t border-line"><p className="text-muted text-[11px] uppercase">Anggota</p><p className="text-[14px] font-semibold mt-1">{data.members.length} orang</p></div></div>
          {confirmOut ? <div className="bg-terra/10 rounded-[22px] p-4"><p className="text-[13px]">Keluar dari Rumahku? Data keluarga tetap tersimpan dan kamu bisa masuk lagi kapan saja.</p><div className="flex gap-2 mt-3"><Btn variant="secondary" className="flex-1 !h-11" onClick={() => setConfirmOut(false)}>Batal</Btn><Btn className="flex-1 !h-11" disabled={busy} onClick={signOut}>{busy ? "Keluar…" : "Ya, Keluar"}</Btn></div></div> : <Btn variant="secondary" className="w-full" onClick={() => setConfirmOut(true)}><LogOut size={18} />Keluar</Btn>}
        </div>
      </Sheet>
    </div>
  );
}
