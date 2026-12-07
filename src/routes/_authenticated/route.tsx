import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Membaca sesi dari cache lokal HP (0 ms) tanpa memanggil server HTTP berulang kali
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw redirect({ to: "/auth" });
  },
  component: () => (
    <>
      <Outlet />
      {/* TabBar menetap di sini agar tidak dibongkar-pasang setiap ganti menu */}
      <TabBar />
    </>
  ),
});
