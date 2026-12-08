import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { TabBar } from "@/components/app/ui";
import { persistSnapshots, restoreSnapshot } from "@/lib/snapshot";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    // Membaca sesi dari cache lokal HP (0 ms) tanpa memanggil server HTTP berulang kali
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw redirect({ to: "/auth" });
    // Show the last saved numbers instantly; they refresh quietly in the background.
    restoreSnapshot(context.queryClient, session.user.id);
    persistSnapshots(context.queryClient, session.user.id);
  },
  component: () => (
    <>
      <Outlet />
      {/* TabBar menetap di sini agar tidak dibongkar-pasang setiap ganti menu */}
      <TabBar />
    </>
  ),
});
