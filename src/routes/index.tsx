import { Wordmark } from "@/components/app/wordmark";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { Btn, Field, TextInput } from "@/components/app/ui";
import { primeChime } from "@/lib/chime";
import { readInvite } from "@/lib/invite";
import { announceLogin, markFreshLogin } from "@/lib/fresh-login";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ruma" },
      { name: "description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Ruma." },
      { property: "og:title", content: "Ruma" },
      { property: "og:description", content: "Catat keuangan, agenda, tugas, dan goals keluarga bersama di Ruma." },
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
  const [sent, setSent] = useState<"up" | "reset" | null>(null);
  const [show, setShow] = useState(false);
  const [invited, setInvited] = useState(false);

  useEffect(() => {
    if (readInvite()) {
      setInvited(true);
      setMode("up");
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let leaving = false;
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      if (!s || leaving) return;
      leaving = true;
      // Logo di atas bergerak ke tengah dulu, baru halaman berganti di baliknya
      timer = setTimeout(() => void navigate({ to: "/beranda", replace: true }), announceLogin());
    });
    return () => {
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Disiapkan saat tombol disentuh agar denting setelah login boleh berbunyi
    primeChime();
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
        else setSent("up");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (error) toast.error(error.message);
        else setSent("reset");
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    try {
      const { error } =
        sent === "up"
          ? await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin } })
          : await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" });
      if (error) toast.error("Belum bisa mengirim ulang. Tunggu sebentar lalu coba lagi.");
      else toast.success("Email sudah dikirim ulang.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    markFreshLogin();
    primeChime();
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
      extraParams: { prompt: "select_account" },
    });
    if (r.error) toast.error("Gagal masuk. Coba lagi.");
  }

  const heading =
    mode === "up" ? "Buat akun Ruma" : mode === "reset" ? "Atur ulang kata sandi" : "Selamat datang kembali";

  return (
    <div className="min-h-screen mx-auto max-w-[440px] flex flex-col px-5 py-6 gap-4">
      <div data-ruma-card className="bg-terra text-surface rounded-[24px] p-5">
        <span data-ruma-target className="flex mb-4">
          <Wordmark className="h-[24px]" />
        </span>
        <h1 className="font-display font-semibold text-[24px] leading-[1.15]">{heading}</h1>
        <p className="mt-1.5 opacity-90 text-[13px]">
          {invited
            ? "Kamu diundang bergabung. Buat akun atau masuk dulu, ya."
            : "Satu rumah untuk keuangan & keluarga."}
        </p>
      </div>

      {sent ? (
        <div role="status" className="bg-surface rounded-[24px] p-5 space-y-3 text-center animate-in fade-in slide-in-from-bottom-2">
          <MailCheck size={40} aria-hidden="true" className="mx-auto text-terra" />
          <p className="font-semibold">Cek emailmu</p>
          <p className="text-[13px] text-muted">
            {sent === "up" ? "Tautan konfirmasi" : "Tautan atur ulang kata sandi"} dikirim ke{" "}
            <span className="text-ink font-semibold break-all">{email}</span>
          </p>
          <Btn className="w-full" disabled={busy} onClick={resend}>
            {busy ? "Mengirim…" : "Kirim ulang"}
          </Btn>
          <Btn variant="secondary" className="w-full" onClick={() => { setSent(null); setMode(sent); }}>
            Ganti email
          </Btn>
          <button type="button" className="text-terra text-[13px] font-semibold py-2" onClick={() => { setSent(null); setMode("in"); }}>
            Kembali ke Masuk
          </button>
        </div>
      ) : (
        <>
          {mode !== "reset" && (
            <>
              <div role="group" aria-label="Masuk atau daftar" className="relative grid grid-cols-2 bg-surface rounded-full p-1">
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-terra motion-safe:transition-transform motion-safe:duration-300",
                    mode === "up" && "translate-x-full",
                  )}
                />
                {(["in", "up"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={cn("relative h-11 rounded-full font-semibold text-[14px] transition-colors", mode === m ? "text-surface" : "text-muted")}
                  >
                    {m === "in" ? "Masuk" : "Daftar"}
                  </button>
                ))}
              </div>
            </>
          )}

          <form onSubmit={submit} className="bg-surface rounded-[24px] p-5 space-y-3">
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
              <Field
                as="div"
                label="Kata sandi"
                action={
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    aria-label={show ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    className="shrink-0 w-8 h-8 grid place-items-center text-muted"
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                }
              >
                <TextInput
                  type={show ? "text" : "password"}
                  aria-label="Kata sandi"
                  required
                  minLength={6}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  placeholder="Min. 6 karakter"
                />
              </Field>
            )}

            <Btn type="submit" disabled={busy} className="w-full">
              {busy ? "Memproses…" : mode === "up" ? "Daftar" : mode === "reset" ? "Kirim tautan" : "Masuk"}
            </Btn>

            {mode !== "up" && (
              <button
                type="button"
                className="block mx-auto py-1 text-[13px] text-terra font-semibold"
                onClick={() => setMode(mode === "in" ? "reset" : "in")}
              >
                {mode === "in" ? "Lupa kata sandi?" : "Kembali ke Masuk"}
              </button>
            )}
          </form>

          {mode !== "reset" && (
            <>
              <div className="flex items-center gap-3 text-muted text-[12px]">
                <span className="h-px bg-line flex-1" />
                atau
                <span className="h-px bg-line flex-1" />
              </div>
              <button
                type="button"
                onClick={google}
                className="w-full h-12 rounded-full border border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] font-medium text-[14px] flex items-center justify-center gap-2.5"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
          </svg>
                Lanjutkan dengan Google
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
