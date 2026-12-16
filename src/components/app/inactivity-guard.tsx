import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Eye, EyeOff, Lock, LogOut } from "lucide-react";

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

  // Selaraskan warna status bar perangkat saat layar terkunci / peringatan muncul
useEffect(() => {
  const targetColor = isAppClosed || isWarningOpen ? "#2B211B" : "#F7EFE6";
  const meta = document.querySelector('meta[name="theme-color"]');

  if (meta) {
    meta.setAttribute("content", targetColor);
  }

  document.documentElement.style.backgroundColor = targetColor;
  document.body.style.backgroundColor = targetColor;

  // Paksa Safari iOS menghitung ulang dan mengambil sampel warna status bar terbaru
  const prevScroll = window.scrollY;
  window.scrollTo(0, prevScroll + 1);
  requestAnimationFrame(() => {
    window.scrollTo(0, prevScroll);
  });

  return () => {
    if (meta) meta.setAttribute("content", "#F7EFE6");
    document.documentElement.style.backgroundColor = "#F7EFE6";
    document.body.style.backgroundColor = "#F7EFE6";
  };
}, [isAppClosed, isWarningOpen]);

  
  // State untuk buka kunci kata sandi
  const [isEnteringPassword, setIsEnteringPassword] = useState(false);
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

  const [isAwake, setIsAwake] = useState(false);
  const [isWakingUp, setIsWakingUp] = useState(false);
  
  const handleTapDragonfly = () => {
    if (isAwake) return;
    setIsWakingUp(true);
    // Animasi bangun bergetar sebentar, lalu tombol muncul
    setTimeout(() => {
      setIsAwake(true);
      setIsWakingUp(false);
    }, 400);
  };
  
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
    setIsEnteringPassword(false);
    setPassword("");
    setIsAwake(false);
    setIsWakingUp(false);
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
      setIsEnteringPassword(false);
      setPassword("");
      setIsAwake(false);
      setIsWakingUp(false);
      toast.success("Sesi dilanjutkan!");
      resetIdleTimer();
    } finally {
      setVerifying(false);
    }
  };

  // Tombol keluar manual sepenuhnya jika diinginkan
  const handleSignOutCompletely = async () => {
    clearAllTimers();
    try {
      localStorage.removeItem("supabase.auth.token");
      await supabase.auth.signOut();
    } catch {
      // Abaikan galat
    }
    window.location.replace("/");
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
      {/* LAYAR CAPUNG MENGANTUK: TAMPILAN TERKUNCI (SESI TETAP ADA)    */}
      {/* ============================================================== */}
      {isAppClosed &&
        typeof document !== "undefined" &&
        createPortal(
        <div className="fixed inset-0 top-0 left-0 w-screen h-[100dvh] z-[99999] bg-[#2B211B] pt-[env(safe-area-inset-top)] text-surface flex flex-col items-center justify-center p-6 text-center select-none">
          {/* Ilustrasi Capung Mengantuk Bertengger Tampak Samping (Asli Tanpa Ubah) */}
          <div className="relative mb-5 flex items-center justify-center w-40 h-32 select-none">
            {/* Animasi Zzz Melayang Lembut */}
            <div className="absolute -top-1 right-6 flex flex-col items-start pointer-events-none">
              <span className="text-sand/80 font-bold text-xs animate-bounce" style={{ animationDelay: "0ms", animationDuration: "2.4s" }}>z</span>
              <span className="text-sand/60 font-bold text-sm ml-2.5 animate-bounce" style={{ animationDelay: "400ms", animationDuration: "2.4s" }}>Z</span>
              <span className="text-terra font-bold text-lg ml-5 animate-bounce" style={{ animationDelay: "800ms", animationDuration: "2.4s" }}>Z</span>
            </div>

              <button
                type="button"
                onClick={handleTapDragonfly}
                className={`cursor-pointer transition-transform active:scale-95 focus:outline-none select-none ${
                  isWakingUp ? "anim-capung-waking" : ""
                } ${isAwake ? "anim-capung-awake" : ""}`}
                title={isAwake ? "Capung sudah bangun" : "Ketuk capung untuk membangunkan"}
              >
              
              <svg
                viewBox="0 0 140 90"
                className="w-36 h-28 overflow-visible drop-shadow-lg"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Definisi Animasi Ayunan Sayap Lembut & Mengangguk */}
                <defs>
                  <style>{`
                    /* Animasi Tidur (Santai & Lambat) */
                    @keyframes capungWingBackSleep {
                      0%, 100% { transform: rotate(-18deg); }
                      50% { transform: rotate(-11deg); }
                    }
                    @keyframes capungWingFrontSleep {
                      0%, 100% { transform: rotate(-12deg); }
                      50% { transform: rotate(-4deg); }
                    }
                  
                    /* Animasi Bangun: Kepakan Sayap Cepat (Flutter) */
                    @keyframes capungFlutterBack {
                      0%, 100% { transform: rotate(-28deg); }
                      50% { transform: rotate(8deg); }
                    }
                    @keyframes capungFlutterFront {
                      0%, 100% { transform: rotate(-22deg); }
                      50% { transform: rotate(14deg); }
                    }
                  
                    /* Animasi Loncat / Terbang Kecil */
                    @keyframes capungHopFlight {
                      0% { transform: translateY(0) rotate(0deg); }
                      30% { transform: translateY(-16px) rotate(-6deg); }
                      70% { transform: translateY(-12px) rotate(-3deg); }
                      100% { transform: translateY(-14px) rotate(-4deg); }
                    }
                  
                    /* Kelas Aktif Berdasarkan State */
                    .capung-sleeping .anim-wing-back {
                      transform-origin: 48px 40px;
                      animation: capungWingBackSleep 3.2s ease-in-out infinite;
                    }
                    .capung-sleeping .anim-wing-front {
                      transform-origin: 48px 40px;
                      animation: capungWingFrontSleep 2.8s ease-in-out infinite;
                    }
                  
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
  
                {/* Ranting Tempat Bertengger */}
                <path
                  d="M 20 66 Q 60 63, 120 67"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="text-sand/25"
                />
                {/* Kuncup daun kecil di ranting */}
                <path
                  d="M 100 66 Q 106 60, 114 62 Q 108 67, 100 66 Z"
                  className="fill-sand/20"
                />
  
                {/* Kaki-kaki yang mencengkeram ranting */}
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
  
                {/* Ekor / Abdomen Beruas Khas Capung (Melengkung Rileks ke Bawah) */}
                <path
                  d="M 52 45 C 68 45, 88 48, 112 58"
                  stroke="currentColor"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  className="text-terra"
                />
                {/* Cincin ruas pada ekor */}
                <path
                  d="M 68 43 L 68 48 M 80 44 L 80 50 M 92 47 L 92 53 M 104 52 L 103 57"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  className="text-ink/30"
                />
  
                {/* Toraks / Punggung Capung */}
                <ellipse cx="48" cy="44" rx="7" ry="6" className="fill-terra" />
  
                {/* SAYAP BELAKANG */}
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
  
                {/* SAYAP DEPAN / UTAMA */}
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
  
                {/* KEPALA & MATA */}
                <g className="anim-head-nod">
                  <circle cx="37" cy="42" r="8" className="fill-terra" />
                  <path
                    d="M 32 42 Q 35 46, 38 42"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 33 36 Q 28 32, 24 35"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    className="text-sand/60"
                  />
                </g>
  
                {/* KEPALA & MATA */}
                <g className="anim-head-nod">
                  <circle cx="37" cy="42" r="8" className="fill-terra" />
                  
                  {/* Jika belum bangun: mata terpejam (garis tidur) */}
                  {!isAwake ? (
                    <path
                      d="M 32 42 Q 35 46, 38 42"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                  ) : (
                    /* Jika sudah bangun: mata melek terbuka bulat */
                    <g className="animate-in zoom-in-75 duration-200">
                      <circle cx="35" cy="42" r="3.2" fill="#FFFFFF" />
                      <circle cx="35.5" cy="41.5" r="1.8" fill="#2B211B" />
                      <circle cx="34.8" cy="40.8" r="0.8" fill="#FFFFFF" />
                    </g>
                  )}
                </g>
              </svg>
            </button>
                        
            {/* Petunjuk jika belum bangun */}
            {!isAwake && (
              <p className="text-[11px] text-surface/50 mt-1 animate-pulse">
                Ketuk capung untuk membuka
              </p>
            )}
          </div>

          <h2 className="text-xl font-semibold tracking-tight text-surface">
            Aplikasi Terkunci
          </h2>
          <p className="text-[12px] text-surface/70 mt-1.5 max-w-[280px] truncate">
            {userEmail ? userEmail : "Sesi diamankan demi privasi data keluarga"}
          </p>

          {/* AREA TOMBOL / INPUT KATA SANDI DI POSISI YANG SAMA */}
          <div className="w-full max-w-[220px] mt-6 min-h-[105px] flex flex-col items-center justify-center">
            
            {!isAwake ? (
              /* Kosong atau placeholder transparan agar tata letak tidak melompat */
              <div className="h-10" />
            ) : !isEnteringPassword ? (
              // TAHAP 1: Tombol Kembali ke Aplikasi
              <button
                type="button"
                onClick={() => setIsEnteringPassword(true)}
                className="w-full h-10 rounded-full bg-terra hover:bg-terra/90 text-surface text-sm font-medium flex items-center justify-center gap-2 active:scale-95 transition-all shadow-md animate-in fade-in zoom-in-95 duration-200"
              >
                <Lock size={15} />
                Kembali ke Aplikasi
              </button>
            ) : (        
              // TAHAP 2: Form Password di Posisi yang Sama
              <form
                onSubmit={handleUnlock}
                className="w-full space-y-3 animate-in fade-in zoom-in-95 duration-200"
              >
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

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEnteringPassword(false);
                      setPassword("");
                    }}
                    className="h-11 px-4 rounded-full bg-surface/10 text-surface/80 hover:bg-surface/20 text-[13px] transition-colors"
                  >
                    Batal
                  </button>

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
        </div>,
        document.body
      )}

      {/* ============================================================== */}
      {/* POP-UP COUNTDOWN 10 DETIK (ASLI TANPA UBAH)                   */}
      {/* ============================================================== */}
      {isWarningOpen && !isAppClosed && (
        <div className="fixed inset-0 top-0 left-0 w-screen h-screen min-h-[100dvh] z-[99999] bg-[#2B211B] text-surface flex flex-col items-center justify-center p-6 text-center select-none pt-[env(safe-area-inset-top,0px)]">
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
