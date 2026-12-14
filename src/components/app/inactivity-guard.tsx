import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { clearSnapshots } from "@/lib/snapshot";
import { toast } from "sonner";
import { ShieldAlert, LogOut } from "lucide-react";

// Konfigurasi waktu (dalam detik)
const INACTIVE_WAIT_SECONDS = 60; // 60 detik hening sebelum countdown muncul
const COUNTDOWN_SECONDS = 15;      // 15 detik durasi hitungan mundur penutupan

export function InactivityGuard() {
  const router = useRouter();
  const queryClient = useQueryClient();

  // Status tampilan
  const [showWarning, setShowWarning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);

  const lastActivityRef = useRef<number>(Date.now());
  const timerCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fungsi saat waktu countdown habis (menutup aplikasi & amankan data)
  const handleCloseApp = useCallback(async () => {
    // 1. Hentikan semua interval
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (timerCheckRef.current) clearInterval(timerCheckRef.current);
    setShowWarning(false);

    toast.info("Aplikasi ditutup otomatis demi keamanan data keluarga.");

    try {
      // 2. Bersihkan snapshot & cache
      clearSnapshots();
      queryClient.clear();

      // 3. Keluar dari sesi Supabase
      await supabase.auth.signOut();

      // 4. Coba tutup tab jika peramban mengizinkan, atau alihkan ke halaman awal
      try {
        window.close();
      } catch {
        // Abaikan jika browser membatasi window.close()
      }

      await router.navigate({ to: "/", replace: true });
    } catch (err) {
      console.error("Gagal menutup sesi:", err);
      window.location.href = "/";
    }
  }, [queryClient, router]);

  // Fungsi untuk mereset pewaktu saat ada sentuhan atau gerakan pengguna
  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now();

    // Jika sedang dalam mode countdown dan pengguna menekan "Saya Masih Di Sini"
    if (showWarning) {
      setShowWarning(false);
      setTimeLeft(COUNTDOWN_SECONDS);
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
    }
  }, [showWarning]);

  // 1. Pantau pergerakan dan sentuhan secara global
  useEffect(() => {
    const handleUserInteraction = () => {
      // Jangan reset jika peringatan countdown sudah terbuka,
      // agar pengguna harus memilih tindakan secara eksplisit.
      if (!showWarning) {
        lastActivityRef.current = Date.now();
      }
    };

    const events = ["mousedown", "mousemove", "touchstart", "keydown", "scroll"];
    events.forEach((evt) => {
      window.addEventListener(evt, handleUserInteraction, { passive: true });
    });

    // Pengecekan status inaktivitas setiap 1 detik
    timerCheckRef.current = setInterval(() => {
      if (showWarning) return;

      const idleDuration = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      if (idleDuration >= INACTIVE_WAIT_SECONDS) {
        // Sudah 60 detik tanpa gerakan, mulai countdown
        setShowWarning(true);
        setTimeLeft(COUNTDOWN_SECONDS);
      }
    }, 1000);

    return () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, handleUserInteraction);
      });
      if (timerCheckRef.current) clearInterval(timerCheckRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [showWarning]);

  // 2. Jalankan hitungan mundur 15 detik saat peringatan muncul
  useEffect(() => {
    if (!showWarning) return;

    countdownIntervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          handleCloseApp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [showWarning, handleCloseApp]);

  if (!showWarning) return null;

  // Kalkulasi animasi progres lingkaran (SVG dashoffset)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (timeLeft / COUNTDOWN_SECONDS) * circumference;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs px-4 animate-in fade-in duration-200">
      <div className="w-full max-w-[340px] bg-surface border border-line rounded-3xl p-6 text-center shadow-float space-y-4">
        
        {/* Lingkaran Animasi Countdown */}
        <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 96 96">
            {/* Jalur Lingkaran Belakang */}
            <circle
              cx="48"
              cy="48"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              fill="transparent"
              className="text-line"
            />
            {/* Lingkaran Progres Animasi */}
            <circle
              cx="48"
              cy="48"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="text-terra transition-all duration-1000 ease-linear"
            />
          </svg>

          {/* Teks Angka Detik di Tengah Lingkaran */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[28px] font-display font-bold text-terra tabular-nums leading-none">
              {timeLeft}
            </span>
            <span className="text-[10px] text-muted font-medium mt-0.5">detik</span>
          </div>
        </div>

        {/* Keterangan */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-1.5 text-terra font-semibold text-[15px]">
            <ShieldAlert size={18} />
            <span>Tidak Ada Aktivitas</span>
          </div>
          <p className="text-[12px] text-muted leading-relaxed">
            Layar tidak bergerak selama 60 detik. Aplikasi akan ditutup dan diamankan dalam {timeLeft} detik.
          </p>
        </div>

        {/* Tombol Aksi */}
        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            onClick={resetActivity}
            className="w-full h-11 rounded-xl bg-terra text-surface font-medium text-[13px] hover:opacity-95 active:scale-[0.98] transition-all shadow-xs"
          >
            Saya Masih Di Sini
          </button>
          <button
            type="button"
            onClick={handleCloseApp}
            className="w-full h-9 rounded-xl text-muted hover:text-ink font-medium text-[12px] flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut size={14} />
            <span>Tutup Sekarang</span>
          </button>
        </div>
      </div>
    </div>
  );
}
