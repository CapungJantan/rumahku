import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { Eye, EyeOff, Lock } from "lucide-react";

// Batas waktu tidak aktif (30 detik) & hitung mundur (10 detik)
const INACTIVITY_TIMEOUT_MS = 30 * 1000;
const COUNTDOWN_SECONDS = 10;

// Daftar rute publik (tidak perlu penghitung waktu saat belum login)
const PUBLIC_PATHS = ["/", "/auth", "/gabung", "/reset-password"];

export function InactivityGuard() {
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const isPublicPage = PUBLIC_PATHS.some((path) =>
    path === "/" ? currentPath === "/" : currentPath.startsWith(path)
  );

  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [isAppClosed, setIsAppClosed] = useState(false);

  // Status capung dibangunkan
  const [isAwake, setIsAwake] = useState(false);
  const [isWakingUp, setIsWakingUp] = useState(false);

  const isGuardActive = isWarningOpen || isAppClosed;

  // Selaraskan warna area atas dengan lapisan redup atau layar terkunci
  useEffect(() => {
    if (!isGuardActive) return;
    const meta = document.querySelector('meta[name="theme-color"]');
    const activeMeta = meta?.cloneNode(true) as HTMLMetaElement | undefined;
    const themeMeta = activeMeta ?? document.createElement("meta");
    themeMeta.name = "theme-color";
    const root = document.documentElement;
    root.setAttribute("data-inactivity-active", isAppClosed ? "locked" : "countdown");
    const colors = getComputedStyle(root);
    themeMeta.content = colors.getPropertyValue(isAppClosed ? "--ink" : "--inactivity-countdown-theme").trim();
    if (meta) meta.replaceWith(themeMeta);
    else document.head.append(themeMeta);

    return () => {
      root.removeAttribute("data-inactivity-active");
      if (meta) themeMeta.replaceWith(meta);
      else themeMeta.remove();
    };
  }, [isGuardActive, isAppClosed]);

  // State untuk kata sandi
  const [userEmail, setUserEmail] = useState<string>("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Ref penanda agar timer latar belakang selalu stabil
  const idleTimerRef = useRef<any>(null);
  const countdownIntervalRef = useRef<any>(null);
  const isWarningOpenRef = useRef(false);
  const isAppClosedRef = useRef(false);

  // Sinkronisasi ref dengan state
  useEffect(() => {
    isWarningOpenRef.current = isWarningOpen;
  }, [isWarningOpen]);

  useEffect(() => {
    isAppClosedRef.current = isAppClosed;
  }, [isAppClosed]);

  // Ambil email dari sesi aktif saat pertama kali dimuat
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setUserEmail(data.user.email);
    });
  }, []);

  // Fungsi getar ramah peramban
  const triggerHaptic = (pattern: number | number[]) => {
    try {
      if (typeof window !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Mengabaikan pembatasan peramban
    }
  };

  // Bersihkan semua timer
  const clearAllTimers = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    idleTimerRef.current = null;
    countdownIntervalRef.current = null;
  };

  // Aksi saat waktu habis: Kunci layar (Capung kembali tertidur)
  const handleCloseApp = async () => {
    clearAllTimers();
    setIsWarningOpen(false);
    setIsAppClosed(true);
    setIsAwake(false);
    setIsWakingUp(false);
    setPassword("");
    triggerHaptic([250]);

    // Pastikan email terbaru terisi
    const { data } = await supabase.auth.getUser();
    if (data.user?.email) setUserEmail(data.user.email);
  };

  // Membangunkan capung saat diketuk
  const handleWakeDragonfly = () => {
    if (isAwake) return;
    triggerHaptic([50, 40, 50]);
    setIsWakingUp(true);
    setTimeout(() => {
      setIsAwake(true);
    }, 120);
  };

  // Memulai hitung mundur 10 detik
  const startCountdown = () => {
    if (isAppClosedRef.current || isWarningOpenRef.current) return;

    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }

    setIsWarningOpen(true);
    setSecondsLeft(COUNTDOWN_SECONDS);
    triggerHaptic([150, 80, 150]);

    countdownIntervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current);
          handleCloseApp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Mengatur ulang hitungan diam saat ada aktivitas sentuhan
  const resetIdleTimer = () => {
    if (isWarningOpenRef.current || isAppClosedRef.current || isPublicPage) return;

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Melanjutkan sesi saat menekan tombol "Saya Disini"
  const handleContinueSession = () => {
    triggerHaptic(50);
    clearAllTimers();
    setIsWarningOpen(false);
    setSecondsLeft(COUNTDOWN_SECONDS);

    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Verifikasi kata sandi untuk membuka kembali layar
  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!password) {
      toast.error("Masukkan kata sandi akun Anda.");
      return;
    }

    setVerifying(true);
    try {
      const emailToUse = userEmail || (await supabase.auth.getUser()).data.user?.email;
      if (!emailToUse) {
        toast.error("Sesi tidak ditemukan. Silakan login kembali.");
        window.location.replace("/");
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });

      if (error) {
        toast.error("Kata sandi salah. Silakan coba lagi.");
        return;
      }

      // Berhasil buka kunci: kembalikan ke halaman aktif
      setIsAppClosed(false);
      setIsAwake(false);
      setIsWakingUp(false);
      setPassword("");
      toast.success("Sesi dilanjutkan!");
      resetIdleTimer();
    } finally {
      setVerifying(false);
    }
  };

  // Masuk ulang via Google / Gmail
  const handleGoogleSignIn = async () => {
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result?.error) {
        toast.error("Gagal masuk dengan Google. Silakan coba lagi.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghubungkan ke Google");
    }
  };

  // Mengatur listener sentuhan & aktivitas
  useEffect(() => {
    if (isPublicPage || isAppClosed) {
      clearAllTimers();
      return;
    }

    resetIdleTimer();

    const activityEvents = ["mousedown", "keydown", "touchstart", "scroll"];
    const onUserActivity = () => resetIdleTimer();

    activityEvents.forEach((evt) => {
      window.addEventListener(evt, onUserActivity, { passive: true });
    });

    return () => {
      clearAllTimers();
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, onUserActivity);
      });
    };
  }, [isPublicPage, isAppClosed]);

  // Lingkaran animasi SVG
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - secondsLeft / COUNTDOWN_SECONDS);

  return (
    <>
      {/* ============================================================== */}
      {/* LAYAR TERKUNCI (CAPUNG INTERAKTIF + INPUT FORM & GMAIL)        */}
      {/* ============================================================== */}
      {isAppClosed && (
        <div className="inactivity-screen fixed inset-0 min-h-[100dvh] z-[99999] bg-ink text-surface flex flex-col items-center justify-center p-6 text-center select-none">
          {/* Tombol Capung: Sentuh untuk bangun */}
          <button
            type="button"
            onClick={handleWakeDragonfly}
            className={`group relative mb-3 flex flex-col items-center justify-center cursor-pointer outline-none transition-transform duration-300 ${
              isAwake ? "-translate-y-2 scale-105" : "active:scale-95"
            }`}
            aria-label={isAwake ? "Capung telah bangun" : "Ketuk capung untuk membuka"}
          >
            {/* Animasi Zzz Melayang (Hanya tampil saat tidur) */}
            {!isAwake && (
              <div className="absolute -top-2 right-4 flex flex-col items-start pointer-events-none transition-opacity duration-200">
                <span className="text-sand/80 font-bold text-xs animate-bounce" style={{ animationDelay: "0ms", animationDuration: "2.4s" }}>z</span>
                <span className="text-sand/60 font-bold text-sm ml-2.5 animate-bounce" style={{ animationDelay: "400ms", animationDuration: "2.4s" }}>Z</span>
                <span className="text-terra font-bold text-lg ml-5 animate-bounce" style={{ animationDelay: "800ms", animationDuration: "2.4s" }}>Z</span>
              </div>
            )}

            <svg
              viewBox="0 0 140 90"
              className="w-36 h-28 overflow-visible drop-shadow-lg"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <style>{`
                  @keyframes capungWingBackSleep {
                    0%, 100% { transform: rotate(-18deg); }
                    50% { transform: rotate(-11deg); }
                  }
                  @keyframes capungWingFrontSleep {
                    0%, 100% { transform: rotate(-12deg); }
                    50% { transform: rotate(-4deg); }
                  }
                  @keyframes capungHeadNod {
                    0%, 100% { transform: translateY(0px) rotate(0deg); }
                    50% { transform: translateY(1.5px) rotate(3deg); }
                  }
                  @keyframes capungFlutter {
                    0%, 100% { transform: rotate(-22deg) scaleY(1); }
                    50% { transform: rotate(-2deg) scaleY(0.85); }
                  }
                  .anim-wing-back {
                    transform-origin: 48px 40px;
                    animation: ${isAwake ? "capungFlutter 0.18s ease-in-out infinite" : "capungWingBackSleep 3.2s ease-in-out infinite"};
                  }
                  .anim-wing-front {
                    transform-origin: 48px 40px;
                    animation: ${isAwake ? "capungFlutter 0.14s ease-in-out infinite" : "capungWingFrontSleep 2.8s ease-in-out infinite"};
                  }
                  .anim-head-nod {
                    transform-origin: 40px 42px;
                    animation: ${isAwake ? "none" : "capungHeadNod 4s ease-in-out infinite"};
                  }
                `}</style>
              </defs>

              {/* Ranting Tempat Bertengger */}
              <path
                d="M 20 66 Q 60 63, 120 67"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="text-sand/25"
              />
              <path
                d="M 100 66 Q 106 60, 114 62 Q 108 67, 100 66 Z"
                className="fill-sand/20"
              />

              {/* Kaki-kaki */}
              <path
                d="M 44 49 L 41 58 L 38 65
                   M 50 49 L 50 58 L 48 65
                   M 56 48 L 60 57 L 62 65"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-sand/60"
              />

              {/* Ekor / Abdomen */}
              <path
                d="M 52 45 C 68 45, 88 48, 112 58"
                stroke="currentColor"
                strokeWidth="4.5"
                strokeLinecap="round"
                className="text-terra"
              />
              <path
                d="M 68 43 L 68 48 M 80 44 L 80 50 M 92 47 L 92 53 M 104 52 L 103 57"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                className="text-ink/30"
              />

              {/* Toraks */}
              <ellipse cx="48" cy="44" rx="7" ry="6" className="fill-terra" />

              {/* Sayap Belakang */}
              <g className="anim-wing-back">
                <path
                  d="M 48 40 C 58 32, 85 24, 108 30 C 114 32, 114 36, 106 38 C 84 41, 62 43, 48 40 Z"
                  className="fill-sand/20 stroke-sand/50"
                  strokeWidth="1"
                />
                <path
                  d="M 48 40 C 70 34, 95 31, 108 32"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  className="text-sand/30"
                />
              </g>

              {/* Sayap Depan */}
              <g className="anim-wing-front">
                <path
                  d="M 48 40 C 60 28, 90 18, 114 24 C 120 26, 120 30, 112 33 C 88 38, 64 42, 48 40 Z"
                  className="fill-terra/35 stroke-terra/70"
                  strokeWidth="1.2"
                />
                <path
                  d="M 48 40 C 72 29, 100 25, 114 26"
                  stroke="currentColor"
                  strokeWidth="1"
                  className="text-terra/50"
                />
              </g>

              {/* Kepala & Mata (Berubah saat bangun) */}
              <g className="anim-head-nod">
                <circle cx="37" cy="42" r="8" className="fill-terra" />
                {isAwake ? (
                  // Mata melek terbuka segar
                  <>
                    <circle cx="35" cy="41" r="3.2" fill="#FFFFFF" />
                    <circle cx="34" cy="41" r="1.8" fill="#2B211B" />
                    <circle cx="33.3" cy="40.3" r="0.7" fill="#FFFFFF" />
                  </>
                ) : (
                  // Mata merem tidur
                  <path
                    d="M 32 42 Q 35 46, 38 42"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {/* Antena */}
                <path
                  d="M 33 36 Q 28 32, 24 35"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  className="text-sand/60"
                />
              </g>
            </svg>

            {/* Teks petunjuk halus sebelum diketuk */}
            {!isAwake && (
              <span className="mt-1 text-[11px] text-sand/60 group-hover:text-sand/90 transition-colors animate-pulse">
                Ketuk capung untuk membuka
              </span>
            )}
          </button>

          <h2 className="text-xl font-semibold tracking-tight text-surface">
            Aplikasi Terkunci
          </h2>
          <p className="text-[12px] text-surface/70 mt-1 max-w-[280px] truncate">
            {userEmail ? userEmail : "Sesi diamankan demi privasi data keluarga"}
          </p>

          {/* FORM INPUT KATA SANDI & GMAIL (MUNCUL SETELAH CAPUNG DIKETUK) */}
          <div className="w-full max-w-[230px] mt-4 min-h-[90px] flex flex-col items-center justify-center">
            {isAwake ? (
              <form
                onSubmit={handleUnlock}
                className="w-full space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300"
              >
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoFocus
                    className="w-full h-11 px-4 pr-11 rounded-full bg-surface/10 border border-surface/20 text-surface placeholder:text-surface/40 text-[14px] focus:outline-none focus:border-terra transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-surface/50 hover:text-surface transition-colors p-1"
                    aria-label="Tampilkan sandi"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="flex gap-2 w-full">
                  {/* Tombol Login Ulang Google / Gmail */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={verifying}
                    title="Masuk dengan Google / Gmail"
                    aria-label="Masuk dengan Google / Gmail"
                    className="h-11 w-12 rounded-full bg-surface/10 hover:bg-surface/20 border border-surface/20 text-surface flex items-center justify-center transition-all active:scale-95 disabled:opacity-50 shrink-0 shadow-xs"
                  >
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
                      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
                      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
                    </svg>
                  </button>

                  {/* Tombol Buka Kunci */}
                  <button
                    type="submit"
                    disabled={verifying}
                    className="flex-1 h-11 rounded-full bg-terra hover:bg-terra/90 text-surface font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50 shadow-md"
                  >
                    <Lock size={15} />
                    {verifying ? "Memeriksa…" : "Buka Kunci"}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* POP-UP COUNTDOWN 10 DETIK (DENGAN LATAR REDUP TRANSPARAN)       */}
      {/* ============================================================== */}
      {isWarningOpen && !isAppClosed && (
        <div className="inactivity-screen inactivity-countdown fixed inset-0 min-h-[100dvh] z-[99998] bg-black/60 backdrop-blur-xs flex items-center justify-center p-5 animate-in fade-in duration-200">
          <div className="w-full max-w-[320px] bg-sand rounded-[26px] p-6 text-center text-ink shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Animasi Lingkaran Menyusut */}
            <div className="relative w-20 h-20 mx-auto mb-3 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  className="stroke-ink/10"
                  strokeWidth="5"
                  fill="none"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  className="stroke-terra transition-all duration-1000 ease-linear"
                  strokeWidth="5"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <span className="absolute font-bold text-2xl text-ink font-mono animate-pulse">
                {secondsLeft}
              </span>
            </div>

            <h3 className="font-semibold text-[16px] text-ink">
              Masih Ada?
            </h3>
            <p className="text-[12px] text-muted mt-1 leading-normal">
              Aplikasi akan dikunci otomatis untuk melindungi privasi data keluarga.
            </p>

            <button
              type="button"
              onClick={handleContinueSession}
              className="mt-5 w-full h-11 rounded-full bg-terra text-surface text-sm font-medium hover:opacity-90 active:scale-95 transition-all shadow-xs"
            >
              Saya Disini
            </button>
          </div>
        </div>
      )}
    </>
  );
}
