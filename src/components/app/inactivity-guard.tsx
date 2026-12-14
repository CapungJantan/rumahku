import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
const INACTIVITY_TIMEOUT_MS = 30 * 1000; // 30 detik tanpa interaksi
const COUNTDOWN_SECONDS = 10; // 10 detik hitungan mundur

export function InactivityGuard() {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [isAppClosed, setIsAppClosed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);

  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fungsi saat waktu habis: Logout & Ubah Layar Menjadi Layar Ditutup
  const handleCloseApp = async () => {
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);

    setIsWarningOpen(false);
    setIsAppClosed(true);

    try {
      // Hapus sesi Supabase dan bersihkan penyimpanan lokal
      await supabase.auth.signOut();
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {
      console.error("Gagal melakukan sign out otomatis:", e);
    }
  };

  // Mulai hitung mundur 15 detik
  const startCountdown = () => {
    setIsWarningOpen(true);
    setSecondsLeft(COUNTDOWN_SECONDS);

    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    countdownIntervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current!);
          handleCloseApp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Reset timer 60 detik saat ada sentuhan / gerakan
  const resetIdleTimer = () => {
    if (isWarningOpen || isAppClosed) return;

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(startCountdown, INACTIVITY_TIMEOUT_MS);
  };

  // Pengguna membatalkan penutupan & melanjutkan sesi
  const handleContinueSession = () => {
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    setIsWarningOpen(false);
    setSecondsLeft(COUNTDOWN_SECONDS);
    resetIdleTimer();
  };

  useEffect(() => {
    if (isAppClosed) return;

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"];
    const handleActivity = () => resetIdleTimer();

    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));
    resetIdleTimer();

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [isWarningOpen, isAppClosed]);

  // ==========================================
  // LAYAR 1: TAMPILAN APLIKASI DITUTUP (CAPUNG MENGANTUK)
  // ==========================================
  if (isAppClosed) {
    return (
      <div className="fixed inset-0 z-[9999] bg-ink text-surface flex flex-col items-center justify-center p-6 select-none animate-in fade-in duration-500">
        <div className="max-w-xs w-full text-center flex flex-col items-center">
          
          {/* Ilustrasi Capung Mengantuk Tampak Samping */}
          <div className="relative mb-6 w-36 h-28 flex items-center justify-center">
            
            {/* Animasi Huruf Zzz Melayang */}
            <div className="absolute -top-3 right-6 flex flex-col items-start gap-0.5 pointer-events-none">
              <span className="text-[11px] font-bold text-terra/60 animate-bounce [animation-duration:2s] [animation-delay:0ms]">z</span>
              <span className="text-xs font-bold text-terra/80 animate-bounce [animation-duration:2s] [animation-delay:300ms] ml-2">Z</span>
              <span className="text-sm font-bold text-terra animate-bounce [animation-duration:2s] [animation-delay:600ms] ml-4">Z</span>
            </div>

            {/* Capung Tampak Samping (Gerakan Mengayun Pelan Menahan Kantuk) */}
            <div className="w-full h-full animate-[pulse_3.5s_ease-in-out_infinite]">
              <svg viewBox="0 0 120 80" className="w-full h-full overflow-visible drop-shadow-md">
                
                {/* Sayap Belakang (Lapisan Tipis) */}
                <path
                  d="M 46 33 C 58 14, 88 16, 94 26 C 90 32, 65 35, 46 34"
                  fill="currentColor"
                  className="text-terra/25 origin-[46px_33px] animate-[spin_2.5s_ease-in-out_infinite_alternate]"
                />

                {/* Sayap Utama (Condong ke Belakang, Mengayun Lembut) */}
                <path
                  d="M 44 32 C 60 10, 96 12, 100 24 C 95 31, 68 35, 44 33"
                  fill="currentColor"
                  className="text-terra/45 origin-[44px_32px] animate-[spin_2s_ease-in-out_infinite_alternate]"
                />

                {/* Kaki Menekuk Santai */}
                <path
                  d="M 38 43 L 34 50 M 44 43 L 42 52 M 50 43 L 52 51"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="text-terra/60"
                />

                {/* Badan & Ekor Melengkung Santai ke Bawah */}
                <path
                  d="M 30 38 Q 42 36, 52 40 Q 75 52, 94 62"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="text-terra"
                />

                {/* Kepala Capung */}
                <circle cx="26" cy="38" r="8" fill="currentColor" className="text-terra" />

                {/* Mata Mengantuk / Terpejam (Lengkungan Garis ◡) */}
                <path
                  d="M 22 38 Q 25 42, 28 38"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                {/* Antena Kecil di Kepala */}
                <path
                  d="M 24 31 Q 20 26, 17 25"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  className="text-terra"
                />
              </svg>
            </div>
          </div>

          {/* Teks Informasi */}
          <h2 className="text-xl font-bold font-brand tracking-tight mb-2 text-surface">
            Aplikasi Ditutup
          </h2>
          <p className="text-xs text-surface/60 leading-relaxed mb-8">
            @capungjantan
          </p>

          {/* Tombol Masuk Kembali */}
          <button
            onClick={() => window.location.replace("/")}
            className="w-full py-3 px-4 bg-terra text-surface font-semibold text-sm rounded-xl hover:opacity-90 active:scale-[0.99] transition-all shadow-md"
          >
            Buka Rumahku Kembali
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // LAYAR 2: POP-UP HITUNG MUNDUR (COUNTDOWN 15 DETIK)
  // ==========================================
  if (isWarningOpen) {
    const circumference = 2 * Math.PI * 34; // r = 34
    const offset = circumference * (1 - secondsLeft / COUNTDOWN_SECONDS);

    return (
      <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-ink/70 backdrop-blur-xs animate-in fade-in duration-200">
        <div className="bg-surface text-ink w-full max-w-xs rounded-2xl p-6 shadow-2xl flex flex-col items-center text-center border border-surface-tint animate-in zoom-in-95 duration-200">
          
          {/* Lingkaran Animasi Countdown */}
          <div className="relative w-24 h-24 mb-4 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="currentColor"
                strokeWidth="6"
                fill="transparent"
                className="text-surface-tint"
              />
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="currentColor"
                strokeWidth="6"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                strokeLinecap="round"
                fill="transparent"
                className="text-terra transition-all duration-1000 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-3xl font-bold font-brand text-terra animate-pulse">
                {secondsLeft}
              </span>
            </div>
          </div>

          <h3 className="text-base font-bold font-brand mb-1">
            Masih di Sana?
          </h3>
          <p className="text-xs text-ink/60 mb-5 leading-relaxed">
            Dalam <span className="font-semibold text-terra">{secondsLeft} detik</span> aplikasi akan ditutup untuk melindungi data saldo Anda.
          </p>

          <button
            onClick={handleContinueSession}
            className="w-full py-2.5 bg-terra text-surface text-sm font-semibold rounded-xl hover:opacity-90 active:scale-[0.99] transition-all shadow-sm"
          >
            Lanjutkan Sesi
          </button>
        </div>
      </div>
    );
  }

  return null;
}
