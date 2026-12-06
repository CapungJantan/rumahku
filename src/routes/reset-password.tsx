import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Btn, Field, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Atur ulang kata sandi · Rumahku" }, { name: "description", content: "Buat kata sandi baru untuk akun Rumahku." }, { property: "og:title", content: "Atur ulang kata sandi · Rumahku" }, { property: "og:description", content: "Buat kata sandi baru." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Reset,
});
function Reset() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) toast.error(error.message); else { toast.success("Kata sandi diperbarui"); navigate({ to: "/beranda" }); }
  }
  return (
    <div className="min-h-screen mx-auto max-w-[440px] px-5 py-10">
      <h1 className="font-display font-semibold text-[28px] mb-6">Kata sandi baru</h1>
      <form onSubmit={save} className="bg-surface rounded-[28px] p-5 space-y-4">
        <Field label="Kata sandi baru"><TextInput type="password" minLength={6} required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Btn type="submit" className="w-full">Simpan</Btn>
      </form>
    </div>
  );
}
