import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Waktu tunggu hening: 30 detik (bisa diubah)
const INACTIVITY_LIMIT_MS = 30 * 1000;
// Durasi hitungan mundur: 10 detik
const COUNTDOWN_SECONDS = 10;

export function InactivityGuard() {
  const [isCountdown, setIsCountdown] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);

  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fungsi saat waktu habis: hanya logout lalu tutup aplikasi
  const handleTimeout = async () => {
    setIsCountdown(false);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    // 1. Logout
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Gagal logout:", err);
    }

    // 2. Tutup aplikasi
    window.close();
  };

  const startCountdown = () => {
    setIsCountdown(true);
    setSecondsLeft(COUNTDOWN_SECONDS);

    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    countdownIntervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          handleTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const resetTimer = () => {
    // Jika animasi countdown sedang aktif, sentuhan/klik membatalkannya
    if (isCountdown) {
      setIsCountdown(false);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    }

    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);

    // Pasang ulang timer 60 detik
    inactivityTimerRef.current = setTimeout(() => {
      startCountdown();
    }, INACTIVITY_LIMIT_MS);
  };

  useEffect(() => {
    // Daftar interaksi pengguna yang mendeteksi aktivitas
    const events = [
      "mousedown",
      "mousemove",
      "touchstart",
      "touchmove",
      "keydown",
      "scroll",
      "click",
    ];

    // Mulai timer pertama kali saat komponen dimuat
    resetTimer();

    // Pasang listener untuk setiap interaksi
    events.forEach((evt) => {
      window.addEventListener(evt, resetTimer, { passive: true });
    });

    return () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      events.forEach((evt) => {
        window.removeEventListener(evt, resetTimer);
      });
    };
  }, []);

  // Jika belum masuk masa countdown, tidak merender apapun
  if (!isCountdown) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-300">
      <div className="w-full max-w-sm rounded-2xl bg-surface p-6 text-center shadow-2xl border border-terra/20">
        {/* Lingkaran Animasi Angka Hitung Mundur */}
        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-terra/10 text-terra">
          <span className="text-3xl font-bold font-brand animate-pulse">
            {secondsLeft}
          </span>
          <svg className="absolute inset-0 h-full w-full -rotate-90">
            <circle
              cx="40"
              cy="40"
              r="34"
              stroke="currentColor"
              strokeWidth="4"
              className="text-terra/20"
              fill="transparent"
            />
            <circle
              cx="40"
              cy="40"
              r="34"
              stroke="currentColor"
              strokeWidth="4"
              fill="transparent"
              strokeDasharray={2 * Math.PI * 34}
              strokeDashoffset={
                (2 * Math.PI * 34) * (1 - secondsLeft / COUNTDOWN_SECONDS)
              }
              className="text-terra transition-all duration-1000 ease-linear"
            />
          </svg>
        </div>

        <h3 className="text-lg font-semibold text-ink">Tidak Ada Aktivitas</h3>
        <p className="mt-2 text-sm text-sand leading-relaxed">
          Aplikasi akan otomatis logout dan ditutup dalam{" "}
          <strong className="text-ink">{secondsLeft} detik</strong> demi keamanan data Anda.
        </p>

        {/* Tombol Lanjutkan Aktivitas */}
        <button
          type="button"
          onClick={resetTimer}
          className="mt-5 w-full rounded-xl bg-terra py-3 text-sm font-medium text-white shadow-sm hover:opacity-95 active:scale-98 transition-transform"
        >
          Saya Masih Menggunakan Aplikasi
        </button>
      </div>
    </div>
  );
}
