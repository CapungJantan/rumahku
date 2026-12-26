import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { DatabaseBackup, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { homeQuery } from "@/lib/home.functions";
import { Badge, Btn, Card, Screen, SectionTitle } from "@/components/app/ui";
import { MenuRow } from "@/components/app/menu-row";
import { SecuritySheet } from "@/components/app/security-sheet";
import { BackupSheet } from "@/components/app/backup-sheet";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan · Rumahku" },
      { name: "description", content: "Kelola akun, keamanan, dan data keluarga." },
      { property: "og:title", content: "Pengaturan · Rumahku" },
      { property: "og:description", content: "Kelola akun, keamanan, dan data keluarga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PengaturanPage,
});

function PengaturanPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data } = useQuery(homeQuery());

  const [busy, setBusy] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [sheet, setSheet] = useState<"security" | "backup" | null>(null);

  const meName = data?.me?.name || "Saya";
  const familyName = data?.family?.name || "Keluarga";
  const isParent = Boolean(data?.me?.role === "parent" || data?.me?.is_head);
  const myRole = isParent ? "Orang Tua" : "Anggota";

  async function handleRefresh() {
    setBusy(true);
    try {
      await queryClient.invalidateQueries();
      toast.success("Data terbaru berhasil dimuat ulang.");
    } catch {
      toast.error("Gagal memuat ulang data.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setBusy(false);
      toast.error("Belum bisa keluar. Coba lagi.");
      return;
    }
    setConfirmOut(false);
    setBusy(false);
    await router.navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px]">
      <Screen className="space-y-5 pt-3">
        {/* Ringkasan Akun */}
        <Card className="bg-surface border border-line p-4 space-y-0.5">
          <p className="font-semibold text-[15px] break-words">{meName}</p>
          <div className="flex items-center gap-2 mt-1">
            <Badge tone="terra">{myRole}</Badge>
            <span className="text-[12px] text-muted break-words">{familyName}</span>
          </div>
        </Card>

        <div className="space-y-2">
          <SectionTitle>Pengaturan</SectionTitle>
          <MenuRow
            icon={<ShieldCheck size={17} />}
            label="Keamanan"
            desc="PIN, kata sandi, biometrik, kunci otomatis"
            onClick={() => setSheet("security")}
          />
          {isParent && (
            <MenuRow
              icon={<DatabaseBackup size={17} />}
              label="Backup"
              desc="Cadangkan dan pulihkan data"
              onClick={() => setSheet("backup")}
            />
          )}
          <MenuRow
            icon={<RefreshCw size={17} className={busy ? "animate-spin" : ""} />}
            label="Muat Ulang Data"
            desc="Tarik data terbaru dari cloud"
            disabled={busy}
            onClick={handleRefresh}
          />
        </div>
        {/* Keluar */}
        <div className="space-y-2">
          <SectionTitle>Akun</SectionTitle>
          {confirmOut ? (
            <Card className="bg-destructive/10 border border-destructive/20 p-4 text-center space-y-2.5">
              <p className="text-[13px] text-destructive font-medium">
                Yakin keluar dari Rumahku? Data keluarga tetap tersimpan dan kamu bisa masuk lagi
                kapan saja.
              </p>
              <div className="flex gap-2">
                <Btn variant="secondary" className="flex-1" onClick={() => setConfirmOut(false)}>
                  Batal
                </Btn>
                <Btn className="flex-1" disabled={busy} onClick={signOut}>
                  {busy ? "…" : "Keluar"}
                </Btn>
              </div>
            </Card>
          ) : (
            <MenuRow
              icon={<LogOut size={17} />}
              label="Keluar dari Rumahku"
              desc="Sesi berakhir; data keluarga tetap aman"
              destructive
              onClick={() => setConfirmOut(true)}
            />
          )}
        </div>
      </Screen>

      <SecuritySheet
        open={sheet === "security"}
        onClose={() => setSheet(null)}
        userId={data?.me?.user_id ?? undefined}
      />
      <BackupSheet
        open={isParent && sheet === "backup"}
        onClose={() => setSheet(null)}
        familyId={data?.family?.id}
        familyName={familyName}
      />
    </div>
  );
}
