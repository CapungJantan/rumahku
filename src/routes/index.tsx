import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Btn, Field, Mark, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ruma" },
      { name: "description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Rumahku." },
      { property: "og:title", content: "Ruma" },
      { property: "og:description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Rumahku." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/beranda", replace: true });
  },
  component: Welcome,
});

function Welcome() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) navigate({ to: "/beranda", replace: true });
    });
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
        const { error } = await supabase.auth.signUp({
          email,
          password: pw,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) toast.error(error.message);
        else setSent("Cek emailmu untuk konfirmasi akun, lalu kembali ke sini untuk masuk.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (error) toast.error(error.message);
        else setSent("Tautan untuk mengatur ulang kata sandi sudah dikirim ke emailmu.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function oauth(p: "google" | "apple") {
  const r = await lovable.auth.signInWithOAuth(p, {
    redirect_uri: window.location.origin,
    ...(p === "google" ? { extraParams: { prompt: "select_account" } } : {}),
  });
  if (r.error) toast.error(p === "apple" ? "Masuk dengan Apple belum aktif." : "Gagal masuk. Coba lagi.");
}


  return (
    <div className="min-h-screen mx-auto max-w-[440px] flex flex-col px-5 py-6 gap-4">
      <div className="flex items-center gap-1.5">
        <Mark className="w-5 h-5 text-terra" />
        <span className="font-brand text-[18px] font-medium">Rumahku</span>
      </div>

      <div className="bg-terra text-surface rounded-[24px] p-5">
        <Mark className="w-9 h-9 mb-3 opacity-90" />
        <h1 className="font-display font-semibold text-[24px] leading-[1.15]">
          Satu rumah untuk keuangan & keluarga.
        </h1>
        <p className="mt-2 opacity-85 text-[13px]">
          Catat keuangan, atur agenda, dan kejar goals keluarga bersama.
        </p>
      </div>

      {sent ? (
        <div className="bg-surface rounded-[24px] p-5 space-y-4">
          <p>{sent}</p>
          <Btn variant="secondary" className="w-full" onClick={() => { setSent(null); setMode("in"); }}>
            Kembali ke Masuk
          </Btn>
        </div>
      ) : (
        <div className="bg-surface rounded-[24px] p-5 space-y-3">
          <form onSubmit={submit} className="space-y-3">
            <Field label="Email">
              <TextInput
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
              />
            </Field>

            {mode !== "reset" && (
              <Field label="Kata sandi">
                <TextInput
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  placeholder="Minimal 6 karakter"
                />
              </Field>
            )}

            <Btn type="submit" disabled={busy} className="w-full">
              {busy ? "Memproses…" : mode === "up" ? "Daftar" : mode === "reset" ? "Kirim tautan" : "Masuk"}
            </Btn>
          </form>

          <div className="flex justify-between text-[12px]">
            <button type="button" className="text-muted" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? (
                <>Belum punya akun? <span className="text-terra font-semibold">Daftar</span></>
              ) : (
                <>Sudah punya akun? <span className="text-terra font-semibold">Masuk</span></>
              )}
            </button>
            {mode === "in" && (
              <button type="button" className="text-muted" onClick={() => setMode("reset")}>
                Lupa kata sandi?
              </button>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2 mt-2">
        <div className="flex items-center gap-3 text-muted text-[12px]">
          <span className="h-px bg-line flex-1" />atau<span className="h-px bg-line flex-1" />
        </div>
        <button
          type="button"
          onClick={() => oauth("google")}
          className="w-full h-12 rounded-full border border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] font-medium text-[14px] flex items-center justify-center gap-2.5"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
          </svg>
          Continue with Google
        </button>
        <button
          type="button"
          onClick={() => oauth("apple")}
          className="w-full h-12 rounded-full bg-[#000000] text-[#FFFFFF] font-medium text-[14px] flex items-center justify-center gap-2.5"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.46c.62-.75 1.04-1.8 0.92-2.85-.9.04-1.99.6-2.63 1.35-.58.67-1.08 1.74-.95 2.77 1.01.08 2.04-.52 2.66-1.27z" />
          </svg>
          Continue with Apple
        </button>
        <p className="text-center text-muted text-[12px] pt-1">
          Punya kode undangan? Masuk dulu, lalu pilih “Gabung keluarga”.
        </p>
      </div>
    </div>
  );
}
