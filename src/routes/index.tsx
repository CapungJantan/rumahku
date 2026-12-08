import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Btn, Mark, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rumahku — Keuangan & Keluarga dalam satu rumah" },
      { name: "description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Rumahku." },
      { property: "og:title", content: "Rumahku — Keuangan & Keluarga" },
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
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin });
    if (r.error) toast.error(p === "apple" ? "Masuk dengan Apple belum aktif." : "Gagal masuk. Coba lagi.");
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px] flex flex-col px-5 py-6 gap-3">
      {/* Kotak Terakota: Logo Rumahku di dalam + Kalimat Sambutan di bawahnya */}
      <div className="bg-terra text-surface rounded-[22px] p-5">
        <div className="flex items-center gap-2 mb-2.5">
          <Mark className="w-6 h-6 text-surface" />
          <span className="font-brand text-[18px] font-medium tracking-tight">Rumahku</span>
        </div>
        <h1 className="font-display font-semibold text-[21px] leading-[1.15]">
          Satu rumah untuk keuangan & keluarga.
        </h1>
        <p className="mt-1.5 opacity-85 text-[12.5px]">
          Catat keuangan, atur agenda, dan kejar goals keluarga bersama.
        </p>
      </div>

      {sent ? (
        <div className="bg-surface rounded-[20px] p-4 space-y-3">
          <p className="text-[13px]">{sent}</p>
          <Btn variant="secondary" className="w-full h-10 text-[13px]" onClick={() => { setSent(null); setMode("in"); }}>
            Kembali ke Masuk
          </Btn>
        </div>
      ) : (
        /* Kotak Entry Rapat & Minimalis (Tanpa Tulisan Judul Masuk) */
        <div className="bg-surface rounded-[20px] p-4 space-y-2.5">
          {mode === "reset" && (
            <p className="text-[12px] text-muted">Masukkan email untuk atur ulang kata sandi:</p>
          )}

          <form onSubmit={submit} className="space-y-2">
            <div className="space-y-1">
              <span className="text-[12px] text-muted ml-1">Email</span>
              <TextInput
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="h-10 text-[13.5px] px-4"
              />
            </div>

            {mode !== "reset" && (
              <div className="space-y-1">
                <span className="text-[12px] text-muted ml-1">Kata sandi</span>
                <TextInput
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="h-10 text-[13.5px] px-4"
                />
              </div>
            )}

            <div className="pt-1">
              <Btn type="submit" disabled={busy} className="w-full h-10 text-[13.5px]">
                {busy ? "Memproses…" : mode === "up" ? "Daftar" : mode === "reset" ? "Kirim tautan" : "Masuk"}
              </Btn>
            </div>
          </form>

          {/* Tautan beralih akun */}
          <div className="flex justify-between items-center text-[11.5px] pt-0.5">
            <button type="button" className="text-muted" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? (
                <>Belum punya akun? <span className="text-terra font-semibold">Daftar</span></>
              ) : (
                <>Sudah punya akun? <span className="text-terra font-semibold">Masuk</span></>
              )}
            </button>
            {mode === "in" && (
              <button type="button" className="text-muted hover:text-ink" onClick={() => setMode("reset")}>
                Lupa kata sandi?
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tombol Masuk Pihak Ketiga di Bawah */}
      <div className="space-y-2 mt-auto pt-1">
        <div className="flex items-center gap-3 text-muted text-[11.5px]">
          <span className="h-px bg-line flex-1" />atau<span className="h-px bg-line flex-1" />
        </div>
        <button
          type="button"
          onClick={() => oauth("google")}
          className="w-full h-11 rounded-full border border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] font-medium text-[13.5px] flex items-center justify-center gap-2.5 active:scale-[0.99] transition-transform"
        >
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24">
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
          className="w-full h-11 rounded-full bg-[#000000] text-[#FFFFFF] font-medium text-[13.5px] flex items-center justify-center active:scale-[0.99] transition-transform"
        >
          Continue with Apple
        </button>
        <p className="text-center text-muted text-[11.5px] pt-0.5">
          Punya kode undangan? Masuk dulu, lalu pilih “Gabung keluarga”.
        </p>
      </div>
    </div>
  );
}
