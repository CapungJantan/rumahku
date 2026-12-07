import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { TabBar } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Membaca sesi dari memori lokal (0 ms) tanpa roundtrip HTTP ke server setiap kali klik menu
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw redirect({ to: "/auth" });
  },
  component: () => (
    <>
      <Outlet />
      {/* TabBar tetap terpasang di shell aplikasi sehingga tidak perlu render ulang */}
      <TabBar />
    </>
  ),
});
