import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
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

  // Status animasi capung bangun & interaksi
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

  // State untuk form kata sandi
  const [userEmail, setUserEmail] = useState<string>("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Ref penanda timer latar belakang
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

  // Fungsi getar haptik ramah perangkat
  const triggerHaptic = (pattern: number | number[]) => {
    try {
      if (typeof window !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Abaikan pembatasan peramban
    }
  };

  // Bersihkan semua timer
  const clearAllTimers = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    idleTimerRef.current = null;
    countdownIntervalRef.current = null;
  };

  // Aksi saat waktu habis: Kunci layar
  const handleCloseApp = async () => {
    clearAllTimers();
    setIsWarningOpen(false);
    setIsAppClosed(true);
    setIsAwake(false);
    setIsWakingUp(false);
    setPassword("");
    triggerHaptic([250]);

    const { data } = await supabase.auth.getUser();
    if (data.user?.email) setUserEmail(data.user.email);
  };

  // Aksi ketuk capung untuk membangunkan dan memunculkan input
  const handleWakeDragonfly = () => {
    if (isAwake) return;
    triggerHaptic([40, 60, 40]);
    setIsWakingUp(true);
    setIsAwake(true);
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

  // Mengatur ulang timer aktivitas
  const resetIdleTimer = () => {
    if (isWarningOpenRef.current || isAppClosedRef.current || isPublicPage) return;

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Melanjutkan sesi dari pop-up peringatan countdown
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

      // Berhasil buka kunci: kembalikan tampilan ke halaman aktif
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

  // Login ulang cepat menggunakan akun Google/Gmail
  const handleGoogleSignIn = async () => {
    try {
      triggerHaptic(50);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error(err.message || "Gagal masuk dengan Google");
    }
  };

  // Listener sentuhan & aktivitas pengguna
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

  // Lingkaran animasi SVG countdown
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - secondsLeft / COUNTDOWN_SECONDS);

  return (
    <>
      {/* ============================================================== */}
      {/* LAYAR CAPUNG TERKUNCI DENGAN INTERAKSI BANGUN                 */}
      {/* ============================================================== */}
      {isAppClosed && (
        <div className="inactivity-screen fixed inset-0 min-h-[100dvh] z-[99999] bg-ink text-surface flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in duration-300">
          
          {/* Capung Interaktif: Bisa Diketuk untuk Bangun & Loncat */}
          <button
            type="button"
            onClick={handleWakeDragonfly}
            className={`relative mb-4 flex flex-col items-center justify-center w-48 h-36 select-none focus:outline-none group cursor-pointer transition-transform ${
              isAwake ? "cursor-default" : "active:scale-95"
            }`}
            aria-label="Bangunkan capung untuk membuka kunci"
          >
            {/* Animasi Zzz Melayang (Hanya Saat Masih Tidur) */}
            {!isAwake && (
              <div className="absolute top-1 right-6 flex flex-col items-start pointer-events-none transition-opacity duration-300">
                <span className="text-sand/80 font-bold text-xs animate-bounce" style={{ animationDelay: "0ms", animationDuration: "2.4s" }}>z</span>
                <span className="text-sand/60 font-bold text-sm ml-2.5 animate-bounce" style={{ animationDelay: "400ms", animationDuration: "2.4s" }}>Z</span>
                <span className="text-terra font-bold text-lg ml-5 animate-bounce" style={{ animationDelay: "800ms", animationDuration: "2.4s" }}>Z</span>
              </div>
            )}

            <svg
              viewBox="0 0 140 90"
              className="w-40 h-30 overflow-visible drop-shadow-xl"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Definisi Animasi: Tidur Santai vs Loncat & Kepakan Cepat Saat Bangun */}
              <defs>
                <style>{`
                  /* 1. Sayap santai saat tidur */
                  @keyframes capungWingBackSleep {
                    0%, 100% { transform: rotate(-18deg); }
                    50% { transform: rotate(-11deg); }
                  }
                  @keyframes capungWingFrontSleep {
                    0%, 100% { transform: rotate(-12deg); }
                    50% { transform: rotate(-4deg); }
                  }
                  @keyframes capungHeadSleep {
                    0%, 100% { transform: translateY(0px) rotate(0deg); }
                    50% { transform: translateY(1.5px) rotate(3deg); }
                  }

                  /* 2. Sayap mengepak cepat bergetar saat bangun */
                  @keyframes capungFlutterBack {
                    0%, 100% { transform: rotate(-22deg); }
                    50% { transform: rotate(18deg); }
                  }
                  @keyframes capungFlutterFront {
                    0%, 100% { transform: rotate(-15deg); }
                    50% { transform: rotate(26deg); }
                  }

                  /* 3. Loncat memantul ke atas saat disentuh */
                  @keyframes capungHopFlight {
                    0% { transform: translateY(0px) scale(1); }
                    30% { transform: translateY(-16px) scale(1.08); }
                    60% { transform: translateY(-8px) scale(1.03); }
                    80% { transform: translateY(-13px) scale(1.05); }
                    100% { transform: translateY(-10px) scale(1.05); }
                  }

                  .anim-wing-back {
                    transform-origin: 48px 40px;
                    animation: ${isAwake ? "capungFlutterBack 0.13s ease-in-out infinite alternate" : "capungWingBackSleep 3.2s ease-in-out infinite"};
                  }
                  .anim-wing-front {
                    transform-origin: 48px 40px;
                    animation: ${isAwake ? "capungFlutterFront 0.10s ease-in-out infinite alternate" : "capungWingFrontSleep 2.8s ease-in-out infinite"};
                  }
                  .anim-head {
                    transform-origin: 40px 42px;
                    animation: ${isAwake ? "none" : "capungHeadSleep 4s ease-in-out infinite"};
                  }
                  .anim-capung-body {
                    transform-origin: 60px 45px;
                    animation: ${isAwake ? "capungHopFlight 0.65s cubic-bezier(0.2, 1.4, 0.4, 1) forwards" : "none"};
                  }
                `}</style>
              </defs>

              {/* Ranting Tempat Bertengger (Tetap di Tempat) */}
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

              {/* Grup Tubuh Capung (Melakukan Loncat ke Atas Saat Bangun) */}
              <g className="anim-capung-body">
                {/* Kaki-kaki capung */}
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

                {/* Ekor beruas melengkung */}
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

                {/* Toraks / Punggung */}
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
                  <path
                    d="M 72 32 L 76 37 M 88 29 L 92 34 M 102 27 L 104 31"
                    stroke="currentColor"
                    strokeWidth="0.8"
                    className="text-terra/30"
                  />
                </g>

                {/* Kepala, Mata & Antena */}
                <g className="anim-head">
                  <circle cx="37" cy="42" r="8" className="fill-terra" />
                  
                  {/* Mata: Terpejam (Tidur) vs Terbuka Bulat Berbinar (Bangun) */}
                  {!isAwake ? (
                    <path
                      d="M 32 42 Q 35 46, 38 42"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                  ) : (
                    <g>
                      <circle cx="35" cy="42" r="3.6" fill="#FFFFFF" />
                      <circle cx="35" cy="42" r="2.2" fill="#1C1613" />
                      <circle cx="34" cy="41" r="0.8" fill="#FFFFFF" />
                    </g>
                  )}

                  <path
                    d="M 33 36 Q 28 32, 24 35"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    className="text-sand/60"
                  />
                </g>
              </g>
            </svg>

            {/* Petunjuk Halus Sebelum Capung Dibangunkan */}
            {!isAwake && (
              <span className="text-[11px] text-surface/60 mt-1 font-normal tracking-wide animate-pulse">
                Ketuk capung untuk melanjutkan
              </span>
            )}
          </button>

          <h2 className="text-xl font-semibold tracking-tight text-surface">
            Aplikasi Terkunci
          </h2>
          <p className="text-[12px] text-surface/70 mt-1.5 max-w-[280px] truncate">
            {userEmail ? userEmail : "Sesi diamankan demi privasi data keluarga"}
          </p>

          {/* AREA FORM: LANGSUNG MUNCUL SETELAH CAPUNG DIKETUK */}
          <div className="w-full max-w-[250px] mt-5 min-h-[95px] flex flex-col items-center justify-center">
            {isAwake && (
              <form
                onSubmit={handleUnlock}
                className="w-full space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300"
              >
                {/* Input Password Akun */}
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Masukkan kata sandi akun"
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

                {/* Baris Tombol: Logo Gmail (Login Ulang) + Buka Kunci */}
                <div className="flex gap-2 items-center">
                  {/* Tombol Gmail Resmi */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    title="Masuk via Google/Gmail"
                    aria-label="Masuk via Google/Gmail"
                    className="h-11 w-12 shrink-0 rounded-full bg-surface text-ink hover:bg-surface/90 flex items-center justify-center active:scale-95 transition-all shadow-md"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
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
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* POP-UP COUNTDOWN 10 DETIK (DENGAN LAPISAN GELAP TRANSPARAN)   */}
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
