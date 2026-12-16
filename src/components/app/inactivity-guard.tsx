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

  // Status interaksi capung terbangun
  const [isAwake, setIsAwake] = useState(false);

  const isGuardActive = isWarningOpen || isAppClosed;

  // Selaraskan warna area atas (theme-color) dengan tema aktif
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

  // Tutup celah putih: Selaraskan warna latar html & body ke hitam (--ink) saat terkunci
  useEffect(() => {
    if (!isAppClosed) return;

    const originalBodyBg = document.body.style.backgroundColor;
    const originalHtmlBg = document.documentElement.style.backgroundColor;

    document.body.style.backgroundColor = "var(--ink)";
    document.documentElement.style.backgroundColor = "var(--ink)";

    return () => {
      document.body.style.backgroundColor = originalBodyBg;
      document.documentElement.style.backgroundColor = originalHtmlBg;
    };
  }, [isAppClosed]);

  // State untuk form kata sandi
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

  // Aksi saat waktu habis: Kunci layar (TIDAK LOGOUT)
  const handleCloseApp = async () => {
    clearAllTimers();
    setIsWarningOpen(false);
    setIsAppClosed(true);
    setIsAwake(false); // Capung mulai dalam keadaan tidur
    setPassword("");
    triggerHaptic([250]);

    // Pastikan email terbaru terisi
    const { data } = await supabase.auth.getUser();
    if (data.user?.email) setUserEmail(data.user.email);
  };

  // Memulai hitung mundur 10 detik
  const startCountdown = () => {
    if (isAppClosedRef.current || isWarningOpenRef.current) return;

    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }

    setSecondsLeft(COUNTDOWN_SECONDS);
    setIsWarningOpen(true);
    triggerHaptic([150, 80, 150]);

    countdownIntervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
          handleCloseApp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Reset timer ketidakaktifan saat pengguna berinteraksi
  const resetIdleTimer = () => {
    if (isAppClosedRef.current || isWarningOpenRef.current) return;

    clearAllTimers();
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Lanjutkan sesi dari pop-up peringatan
  const handleContinueSession = () => {
    triggerHaptic(50);
    clearAllTimers();
    setIsWarningOpen(false);
    resetIdleTimer();
  };

  // Bangunkan capung saat diketuk
  const handleWakeDragonfly = () => {
    if (!isAwake) {
      triggerHaptic([40, 50, 40]);
      setIsAwake(true);
    }
  };

  // Verifikasi kata sandi & buka kunci layar
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      toast.error("Masukkan kata sandi akun Anda.");
      return;
    }

    if (!userEmail) {
      const { data } = await supabase.auth.getUser();
      if (!data.user?.email) {
        toast.error("Sesi tidak ditemukan. Silakan masuk ulang.");
        window.location.replace("/auth");
        return;
      }
      setUserEmail(data.user.email);
    }

    setVerifying(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: password.trim(),
      });

      if (error) {
        triggerHaptic([100, 50, 100]);
        toast.error("Kata sandi salah. Silakan coba lagi.");
        return;
      }

      triggerHaptic(100);
      setIsAppClosed(false);
      setIsAwake(false);
      setPassword("");
      toast.success("Sesi dilanjutkan!");
      resetIdleTimer();
    } finally {
      setVerifying(false);
    }
  };

  // Login ulang cepat lewat Google/Gmail
  const handleGoogleSignIn = async () => {
    try {
      triggerHaptic(50);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          queryParams: userEmail ? { login_hint: userEmail } : undefined,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error(err.message || "Gagal masuk dengan Google");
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

  // Lingkaran animasi SVG hitung mundur
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - secondsLeft / COUNTDOWN_SECONDS);

  return (
    <>
      {/* ============================================================== */}
      {/* LAYAR CAPUNG: TAMPILAN TERKUNCI (SESI TETAP ADA)              */}
      {/* ============================================================== */}
      {isAppClosed && (
        <div
          className="inactivity-screen fixed -inset-y-[20vh] inset-x-0 z-[99999] bg-ink text-surface flex flex-col items-center justify-center p-6 text-center select-none"
        >
          {/* Layar Blokir Putar Perangkat (Khusus Layar Kunci - Tema Gelap) */}
          <div className="fixed inset-0 z-[100000] hidden flex-col items-center justify-center bg-ink px-6 text-center text-surface select-none [@media(orientation:landscape)_and_(max-height:550px)]:flex">
            <div className="w-14 h-14 rounded-full bg-surface/10 text-terra flex items-center justify-center text-2xl mb-3 animate-bounce">
              📱
            </div>
            <p className="font-semibold text-[16px] text-surface">Mohon Putar Perangkat Anda</p>
            <p className="text-[13px] text-surface/60 mt-1 max-w-[280px]">@capungjantan</p>
          </div>

          {/* Ilustrasi Capung Interaktif */}
          <div
            onClick={handleWakeDragonfly}
            className={`relative mb-5 flex items-center justify-center w-40 h-32 select-none cursor-pointer transition-transform duration-200 ${
              !isAwake ? "hover:scale-105 active:scale-95" : ""
            }`}
            title={!isAwake ? "Ketuk capung untuk membangunkan" : undefined}
          >
            {/* Efek Denyut Halus Saat Tertidur */}
            {!isAwake && (
              <div className="absolute inset-2 rounded-full bg-terra/10 animate-ping opacity-30 pointer-events-none" />
            )}

            <svg
              viewBox="0 0 140 90"
              className="w-full h-full overflow-visible drop-shadow-[0_10px_16px_rgba(0,0,0,0.5)]"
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
                  @keyframes capungFlutterBack {
                    0%, 100% { transform: rotate(-35deg) scaleY(0.85); }
                    50% { transform: rotate(15deg) scaleY(1.1); }
                  }
                  @keyframes capungFlutterFront {
                    0%, 100% { transform: rotate(-25deg) scaleY(1.15); }
                    50% { transform: rotate(22deg) scaleY(0.85); }
                  }
                  @keyframes capungHopFlight {
                    0% { transform: translateY(0px); }
                    30% { transform: translateY(-15px); }
                    60% { transform: translateY(-10px); }
                    100% { transform: translateY(-12px); }
                  }
                  .capung-wing-back {
                    transform-origin: 48px 40px;
                    animation: capungWingBackSleep 4s ease-in-out infinite;
                  }
                  .capung-wing-front {
                    transform-origin: 40px 42px;
                    animation: capungWingFrontSleep 3.6s ease-in-out infinite 0.3s;
                  }
                  .capung-head-group {
                    transform-origin: 42px 42px;
                    animation: capungHeadNod 4s ease-in-out infinite;
                  }
                  .capung-awake .capung-body-all {
                    animation: capungHopFlight 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
                  }
                  .capung-awake .capung-wing-back {
                    animation: capungFlutterBack 0.12s ease-in-out infinite !important;
                  }
                  .capung-awake .capung-wing-front {
                    animation: capungFlutterFront 0.10s ease-in-out infinite 0.02s !important;
                  }
                  .capung-awake .capung-head-group {
                    animation: none !important;
                  }
                `}</style>

                {/* Gradien Sayap Transparan */}
                <linearGradient id="capungWingGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#D97757" stopOpacity="0.8" />
                  <stop offset="60%" stopColor="#E28E72" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.15" />
                </linearGradient>

                <linearGradient id="capungAbdomenGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#C45E3D" />
                  <stop offset="100%" stopColor="#8A3C23" />
                </linearGradient>
              </defs>

              {/* Huruf Zzz Melayang Saat Tertidur */}
              {!isAwake && (
                <g className="text-terra/70 font-semibold select-none pointer-events-none">
                  <text
                    x="24"
                    y="32"
                    fontSize="10"
                    fill="currentColor"
                    className="animate-[pulse_2.2s_ease-in-out_infinite]"
                  >
                    z
                  </text>
                  <text
                    x="18"
                    y="22"
                    fontSize="12"
                    fill="currentColor"
                    className="animate-[pulse_2.2s_ease-in-out_infinite_0.4s]"
                  >
                    Z
                  </text>
                  <text
                    x="10"
                    y="11"
                    fontSize="15"
                    fill="currentColor"
                    className="animate-[pulse_2.2s_ease-in-out_infinite_0.8s]"
                  >
                    Z
                  </text>
                </g>
              )}

              {/* Ranting Tempat Bertengger */}
              <g className="text-sand/30">
                <path
                  d="M 20 66 Q 60 63, 120 67"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 85 65 Q 92 58, 98 60"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="98" cy="60" r="2.5" className="fill-terra/60" />
              </g>

              {/* Induk Seluruh Elemen Tubuh Capung */}
              <g className={isAwake ? "capung-awake" : ""}>
                <g className="capung-body-all">
                  {/* Kaki Mencengkeram Ranting */}
                  <g stroke="#2B211B" strokeWidth="1.8" strokeLinecap="round" fill="none">
                    <path d="M 44 49 L 41 58 L 38 65" />
                    <path d="M 49 49 L 48 58 L 47 65" />
                    <path d="M 54 48 L 57 57 L 60 65" />
                  </g>

                  {/* Sayap Belakang */}
                  <g className="capung-wing-back">
                    <path
                      d="M 48 41 C 62 25, 96 16, 122 18 C 126 19, 126 24, 120 26 C 94 33, 68 39, 48 41 Z"
                      fill="url(#capungWingGrad)"
                      stroke="#E28E72"
                      strokeWidth="0.8"
                      strokeOpacity="0.7"
                    />
                    <path
                      d="M 48 41 Q 85 24, 122 19"
                      stroke="#FFFFFF"
                      strokeWidth="0.8"
                      strokeOpacity="0.4"
                      fill="none"
                    />
                  </g>

                  {/* Ekor / Abdomen Beruas */}
                  <path
                    d="M 52 46 Q 78 51, 114 47"
                    stroke="url(#capungAbdomenGrad)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <g stroke="#1A1410" strokeWidth="1" strokeOpacity="0.5">
                    <line x1="62" y1="46" x2="63" y2="50" />
                    <line x1="72" y1="47" x2="73" y2="51" />
                    <line x1="82" y1="47" x2="83" y2="51" />
                    <line x1="92" y1="46" x2="93" y2="50" />
                    <line x1="102" y1="46" x2="103" y2="49" />
                  </g>

                  {/* Dada / Toraks */}
                  <ellipse cx="48" cy="44" rx="7" ry="5.5" className="fill-terra" />

                  {/* Sayap Depan */}
                  <g className="capung-wing-front">
                    <path
                      d="M 42 42 C 58 22, 94 11, 120 12 C 125 13, 125 18, 118 21 C 92 29, 64 38, 42 42 Z"
                      fill="url(#capungWingGrad)"
                      stroke="#E28E72"
                      strokeWidth="1"
                      strokeOpacity="0.9"
                    />
                    <path
                      d="M 42 42 Q 82 20, 120 13"
                      stroke="#FFFFFF"
                      strokeWidth="1"
                      strokeOpacity="0.6"
                      fill="none"
                    />
                  </g>

                  {/* Kepala & Mata */}
                  <g className="capung-head-group">
                    <circle cx="37" cy="42" r="8" className="fill-terra" />

                    {!isAwake ? (
                      /* Mata Terpejam (Tidur) */
                      <path
                        d="M 32 42 Q 35 46, 38 42"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        fill="none"
                      />
                    ) : (
                      /* Mata Melek Bulat & Bersinar (Bangun) */
                      <g className="animate-in zoom-in-50 duration-200">
                        <circle cx="35" cy="42" r="3" fill="#FFFFFF" />
                        <circle cx="36" cy="41.5" r="1.5" fill="#2B211B" />
                      </g>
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
                </g>
              </g>
            </svg>
          </div>

          <h2 className="text-xl font-semibold tracking-tight text-surface">
            Aplikasi Terkunci
          </h2>
          <p className="text-[12px] text-surface/70 mt-1.5 max-w-[280px] truncate">
            {userEmail ? userEmail : "Sesi diamankan demi privasi data keluarga"}
          </p>

          {/* AREA FORM: LANGSUNG MUNCUL SAAT CAPUNG DIKETUK */}
          <div className="w-full max-w-[240px] mt-6 min-h-[105px] flex flex-col items-center justify-center">
            {!isAwake ? (
              // Petunjuk saat capung masih tidur
              <p className="text-[12px] text-surface/60 tracking-wide animate-pulse py-2 select-none">
                Ketuk capung untuk melanjutkan
              </p>
            ) : (
              // Form Password & Tombol Gmail
              <form
                onSubmit={handleUnlock}
                className="w-full space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300"
              >
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Masukkan kata sandi akun"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 px-4 pr-11 rounded-full bg-surface/10 border border-surface/20 text-surface placeholder:text-surface/40 text-[16px] focus:outline-none focus:border-terra transition-colors"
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
                    className="flex-1 h-11 px-4 rounded-full bg-terra text-surface hover:bg-terra/90 font-medium text-[14px] flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Lock size={15} />
                    <span>{verifying ? "Memeriksa…" : "Buka Kunci"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL PERINGATAN: HITUNG MUNDUR 10 DETIK                       */}
      {/* ============================================================== */}
      {isWarningOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/65 backdrop-blur-xs p-5 select-none animate-in fade-in duration-200">
          <div className="w-full max-w-[310px] rounded-3xl bg-surface p-6 text-center shadow-2xl border border-line/50 flex flex-col items-center">
            {/* Animasi Lingkaran Hitung Mundur */}
            <div className="relative mb-4 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90">
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-line/40"
                  fill="transparent"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-terra transition-all duration-1000 ease-linear"
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute text-2xl font-bold text-ink tracking-tight animate-pulse">
                {secondsLeft}
              </span>
            </div>

            <h3 className="text-[17px] font-semibold text-ink">Masih Ada?</h3>
            <p className="text-[13px] text-muted mt-1 leading-relaxed">
              Sesi akan diamankan otomatis demi privasi keluarga Anda.
            </p>

            <button
              onClick={handleContinueSession}
              className="mt-5 w-full h-11 rounded-full bg-terra text-surface hover:bg-terra/90 font-medium text-[14px] shadow-sm active:scale-95 transition-all"
            >
              Saya Disini
            </button>
          </div>
        </div>
      )}
    </>
  );
}
