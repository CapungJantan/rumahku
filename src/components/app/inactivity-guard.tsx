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

  // Selaraskan warna area atas dengan lapisan redup atau layar terkunci.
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

  // Khusus Android: Kunci posisi layar HANYA saat aplikasi terkunci
  useEffect(() => {
    if (!isAppClosed) return;

    const viewportMeta = document.querySelector('meta[name="viewport"]');
    const originalContent = viewportMeta?.getAttribute("content") || "";

    // Tambahkan aturan overlay saat layar terkunci
    if (viewportMeta && !originalContent.includes("interactive-widget")) {
      viewportMeta.setAttribute(
        "content",
        `${originalContent}, interactive-widget=overlays-content`
      );
    }

    // Kembalikan ke pengaturan normal saat layar dibuka kembali
    return () => {
      if (viewportMeta) {
        viewportMeta.setAttribute("content", originalContent);
      }
    };
  }, [isAppClosed]);

  // Kunci tinggi layar fisik & scroll agar keyboard HP TIDAK menggeser elemen
  const [fixedScreenHeight, setFixedScreenHeight] = useState<number | null>(null);

  useEffect(() => {
    if (isAppClosed) {
      setFixedScreenHeight(window.innerHeight);

      const preventScroll = () => {
        if (window.scrollY !== 0) window.scrollTo(0, 0);
      };
      window.addEventListener("scroll", preventScroll, { passive: false });
      document.body.style.overflow = "hidden";

      return () => {
        window.removeEventListener("scroll", preventScroll);
        document.body.style.overflow = "";
      };
    } else {
      setFixedScreenHeight(null);
    }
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

  // Mengatur ulang hitungan diam saat ada sentuhan
  const resetIdleTimer = () => {
    if (isWarningOpenRef.current || isAppClosedRef.current || isPublicPage) return;

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Melanjutkan sesi saat pengguna menekan tombol pada popup peringatan
  const handleContinueSession = () => {
    triggerHaptic(50);
    clearAllTimers();
    setIsWarningOpen(false);
    setSecondsLeft(COUNTDOWN_SECONDS);

    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Bangunkan capung saat diketuk
  const handleWakeDragonfly = () => {
    if (!isAwake) {
      setIsAwake(true);
      triggerHaptic([40, 50, 40]);
    }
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
          style={{ height: fixedScreenHeight ? `${fixedScreenHeight}px` : "100vh" }}
          className="inactivity-screen fixed top-0 left-0 w-full z-[99999] bg-ink text-surface flex flex-col items-center justify-center p-6 text-center select-none overflow-hidden overscroll-none"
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
            {/* Animasi Zzz Melayang Lembut (Hanya saat capung tidur) */}
            {!isAwake && (
              <div className="absolute -top-1 right-6 flex flex-col items-start pointer-events-none">
                <span
                  className="text-sand/80 font-bold text-xs animate-bounce"
                  style={{ animationDelay: "0ms", animationDuration: "2.4s" }}
                >
                  z
                </span>
                <span
                  className="text-sand/60 font-bold text-sm ml-2.5 animate-bounce"
                  style={{ animationDelay: "400ms", animationDuration: "2.4s" }}
                >
                  Z
                </span>
                <span
                  className="text-terra font-bold text-lg ml-5 animate-bounce"
                  style={{ animationDelay: "800ms", animationDuration: "2.4s" }}
                >
                  Z
                </span>
              </div>
            )}

            <svg
              viewBox="0 0 140 90"
              className="w-36 h-28 overflow-visible drop-shadow-lg"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Definisi Keyframes Animasi Tidur vs Terbangun */}
              <defs>
                <style>{`
                  /* Keadaan Tidur: Santai dan Lambat */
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

                  /* Keadaan Bangun: Loncat / Hover Kecil */
                  @keyframes capungHopFlight {
                    0% { transform: translateY(0) rotate(0deg); }
                    30% { transform: translateY(-15px) rotate(-5deg); }
                    70% { transform: translateY(-11px) rotate(-2deg); }
                    100% { transform: translateY(-13px) rotate(-3deg); }
                  }

                  /* Keadaan Bangun: Kepakan Sayap Cepat (Fluttering) */
                  @keyframes capungFlutterBack {
                    0%, 100% { transform: rotate(-26deg); }
                    50% { transform: rotate(6deg); }
                  }
                  @keyframes capungFlutterFront {
                    0%, 100% { transform: rotate(-20deg); }
                    50% { transform: rotate(12deg); }
                  }

                  /* Penerapan Kelas Tidur */
                  .capung-sleeping .anim-wing-back {
                    transform-origin: 48px 40px;
                    animation: capungWingBackSleep 3.2s ease-in-out infinite;
                  }
                  .capung-sleeping .anim-wing-front {
                    transform-origin: 48px 40px;
                    animation: capungWingFrontSleep 2.8s ease-in-out infinite;
                  }
                  .capung-sleeping .anim-head-nod {
                    transform-origin: 40px 42px;
                    animation: capungHeadNod 4s ease-in-out infinite;
                  }

                  /* Penerapan Kelas Bangun */
                  .capung-awake {
                    animation: capungHopFlight 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
                  }
                  .capung-awake .anim-wing-back {
                    transform-origin: 48px 40px;
                    animation: capungFlutterBack 0.12s ease-in-out infinite;
                  }
                  .capung-awake .anim-wing-front {
                    transform-origin: 48px 40px;
                    animation: capungFlutterFront 0.10s ease-in-out infinite;
                  }
                `}</style>
              </defs>

              {/* Ranting Tempat Bertengger (Posisi tetap) */}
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

              {/* Grup Tubuh Capung (Loncat naik saat bangun) */}
              <g className={isAwake ? "capung-awake" : "capung-sleeping"}>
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

                {/* Kepala & Mata Interaktif */}
                <g className="anim-head-nod">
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
              // Petunjuk saat capung masih tidur (murni teks tanpa trigger klik)
              <p className="text-[12px] text-surface/60 tracking-wide animate-pulse py-2 select-none">
                Ketuk capung untuk melanjutkan
              </p>
            ) : (
              // Form Password & Tombol Gmail (Langsung tampil tanpa tombol perantara)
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
                    onFocus={() => window.scrollTo(0, 0)}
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
      {/* POP-UP COUNTDOWN 10 DETIK                                     */}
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

            <h3 className="font-semibold text-[16px] text-ink">Masih Ada?</h3>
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
