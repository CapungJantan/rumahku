import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Batas waktu tidak aktif (30 detik) & hitung mundur (10 detik)
const INACTIVITY_TIMEOUT_MS = 30* 1000;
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

  // Aksi saat waktu habis: tutup aplikasi & keluarkan sesi
  const handleCloseApp = async () => {
    clearAllTimers();
    setIsWarningOpen(false);
    setIsAppClosed(true);

    try {
      // Bersihkan penyimpanan & sesi
      localStorage.removeItem("supabase.auth.token");
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Gagal logout otomatis:", err);
    }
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

  // Mengatur ulang hitungan diam 60 detik saat ada sentuhan
  const resetIdleTimer = () => {
    if (isWarningOpenRef.current || isAppClosedRef.current || isPublicPage) return;

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Melanjutkan sesi saat pengguna menekan tombol
  const handleContinueSession = () => {
    triggerHaptic(50);
    clearAllTimers();
    setIsWarningOpen(false);
    setSecondsLeft(COUNTDOWN_SECONDS);

    // Mulai hitung 60 detik kembali
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_TIMEOUT_MS);
  };

  // Mengatur listener sentuhan & aktivitas
  useEffect(() => {
    // Jangan hitung waktu jika sedang berada di rute publik (login / welcome)
    if (isPublicPage || isAppClosed) {
      clearAllTimers();
      return;
    }

    // Pasang timer awal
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
      {/* LAYAR CAPUNG MENGANTUK: Tetap tampil penuh meski sesi telah logout */}
      {/* ============================================================== */}
      {isAppClosed && (
        <div className="fixed inset-0 z-[99999] bg-ink text-surface flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-500 select-none">
          {/* Ilustrasi Capung Mengantuk Tampak Samping */}
          <div className="relative mb-6 flex items-center justify-center w-36 h-28">
            {/* Animasi Zzz Melayang */}
            <div className="absolute -top-3 right-5 flex flex-col items-start pointer-events-none">
              <span className="text-sand/80 font-bold text-xs animate-bounce" style={{ animationDelay: "0ms" }}>z</span>
              <span className="text-sand/60 font-bold text-sm ml-2 animate-bounce" style={{ animationDelay: "300ms" }}>Z</span>
              <span className="text-terra font-bold text-lg ml-4 animate-bounce" style={{ animationDelay: "600ms" }}>Z</span>
            </div>

            <svg
              viewBox="0 0 120 80"
              className="w-32 h-24 overflow-visible drop-shadow-md animate-[pulse_4s_ease-in-out_infinite]"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Sayap Belakang */}
              <ellipse
                cx="58"
                cy="28"
                rx="20"
                ry="7"
                transform="rotate(-25 58 28)"
                className="fill-terra/25 stroke-terra/50 origin-[48px_36px] animate-[spin_4s_ease-in-out_infinite_alternate]"
                strokeWidth="1.2"
              />
              {/* Sayap Utama */}
              <ellipse
                cx="66"
                cy="22"
                rx="24"
                ry="8"
                transform="rotate(-15 66 22)"
                className="fill-terra/45 stroke-terra origin-[48px_36px] animate-[spin_3s_ease-in-out_infinite_alternate]"
                strokeWidth="1.5"
              />

              {/* Kaki-kaki kecil */}
              <path d="M 44 43 L 42 50 M 50 43 L 50 51 M 56 42 L 58 50" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-sand/50" />

              {/* Badan & Ekor Melengkung Rileks */}
              <path
                d="M 32 38 C 45 36, 75 35, 96 48"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                className="text-terra"
              />

              {/* Kepala Capung */}
              <circle cx="28" cy="38" r="8" className="fill-terra" />

              {/* Mata Terpejam Nyenyak (◡) */}
              <path
                d="M 23 38 Q 26 42, 29 38"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />

              {/* Antena Halus */}
              <path d="M 24 32 Q 20 28, 17 30" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" className="text-sand/60" />
            </svg>
          </div>

          <h2 className="text-xl font-semibold tracking-tight text-surface">
            Aplikasi Ditutup
          </h2>
          <p className="text-[13px] text-surface/70 mt-2 max-w-[280px] leading-relaxed">
            Tidak ada aktivitas selama 60 detik. Sesi keluar otomatis demi keamanan data keuangan keluarga.
          </p>

          <button
            type="button"
            onClick={() => {
              window.location.replace("/");
            }}
            className="mt-7 px-6 h-11 rounded-full bg-terra text-surface text-sm font-medium hover:opacity-90 active:scale-95 transition-all shadow-md"
          >
            Buka Rumahku Kembali
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* POP-UP COUNTDOWN 10 DETIK */}
      {/* ============================================================== */}
      {isWarningOpen && !isAppClosed && (
        <div className="fixed inset-0 z-[99998] bg-black/60 backdrop-blur-xs flex items-center justify-center p-5 animate-in fade-in duration-200">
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
              Masih di Rumahku?
            </h3>
            <p className="text-[12px] text-muted mt-1 leading-normal">
              Aplikasi akan ditutup otomatis untuk melindungi privasi Anda.
            </p>

            <button
              type="button"
              onClick={handleContinueSession}
              className="mt-5 w-full h-11 rounded-full bg-terra text-surface text-sm font-medium hover:opacity-90 active:scale-95 transition-all shadow-xs"
            >
              Lanjutkan Sesi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
