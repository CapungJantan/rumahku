import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Btn, Field, Mark, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Masuk · Rumahku" }, { name: "description", content: "Masuk atau buat akun Rumahku untuk keluargamu." }, { property: "og:title", content: "Masuk ke Rumahku" }, { property: "og:description", content: "Masuk atau buat akun Rumahku." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate({ to: "/beranda", replace: true }); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (s) navigate({ to: "/beranda", replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) toast.error(error.message === "Invalid login credentials" ? "Email atau kata sandi salah." : error.message);
      } else if (mode === "up") {
        const { error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: window.location.origin + "/beranda" } });
        if (error) toast.error(error.message); else setSent("Cek emailmu untuk konfirmasi akun, lalu kembali ke sini untuk masuk.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" });
        if (error) toast.error(error.message); else setSent("Tautan untuk mengatur ulang kata sandi sudah dikirim ke emailmu.");
      }
    } finally { setBusy(false); }
  }
  async function oauth(p: "google" | "lovable") {
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error("Gagal masuk. Coba lagi.");
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px] px-5 py-8">
      <div className="flex items-center gap-1.5 mb-8"><Mark className="w-5 h-5 text-terra" /><span className="font-brand text-[18px] font-medium">Rumahku</span></div>
      <h1 className="font-display font-semibold text-[30px] leading-tight">{mode === "up" ? "Buat akun" : mode === "reset" ? "Lupa kata sandi" : "Selamat datang"}</h1>
      <p className="text-muted mt-1 mb-6">{mode === "reset" ? "Masukkan email akunmu." : "Setiap anggota keluarga punya akun sendiri."}</p>
      {sent ? (
        <div className="bg-surface rounded-[28px] p-5 space-y-4"><p>{sent}</p><Btn variant="secondary" className="w-full" onClick={() => { setSent(null); setMode("in"); }}>Kembali ke Masuk</Btn></div>
      ) : (
        <div className="bg-surface rounded-[28px] p-5 space-y-4">
          {mode !== "reset" && (
            <div className="space-y-3">
              <button type="button" onClick={() => oauth("google")} className="w-full h-12 rounded-full border border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] font-medium text-[14px] flex items-center justify-center gap-2.5">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
                Continue with Google
              </button>
              <button type="button" onClick={() => oauth("lovable")} className="w-full h-12 rounded-full border border-line bg-surface font-medium text-[14px] flex items-center justify-center gap-2.5 [&_svg]:w-[18px] [&_svg]:h-[18px]"><LovableMark />Continue with Lovable</button>
              <div className="flex items-center gap-3 text-muted text-[12px]"><span className="h-px bg-line flex-1" />atau dengan email<span className="h-px bg-line flex-1" /></div>
            </div>
          )}
          <form onSubmit={submit} className="space-y-4">
            <Field label="Email"><TextInput type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" /></Field>
            {mode !== "reset" && <Field label="Kata sandi"><TextInput type="password" required minLength={6} autoComplete={mode === "up" ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Minimal 6 karakter" /></Field>}
            <Btn type="submit" disabled={busy} className="w-full">{busy ? "Memproses…" : mode === "up" ? "Daftar" : mode === "reset" ? "Kirim tautan" : "Masuk"}</Btn>
          </form>
          <div className="flex justify-between text-[13px]">
            <button className="text-terra font-semibold" onClick={() => setMode(mode === "up" ? "in" : "up")}>{mode === "up" ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}</button>
            {mode === "in" && <button className="text-muted" onClick={() => setMode("reset")}>Lupa kata sandi?</button>}
          </div>
        </div>
      )}
    </div>
  );
}
