import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { hideBalances } from "@/components/app/balance-visibility";
import { Wordmark } from "@/components/app/wordmark";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { KeyRound, Fingerprint, Delete, ArrowLeft } from "lucide-react";
import {
  cachePinHash,
  clearDeviceLocks,
  checkBiometricAvailability,
  hasPinRegistered,
  hasBiometricRegistered,
  verifyPin,
  verifyBiometric,
} from "@/lib/security-auth";
import { getAutoLockMs } from "@/lib/auto-lock";
import { playChime, primeChime } from "@/lib/chime";
import { LOGIN_EVENT, LOGO_FLIGHT_MS, takeFreshLogin } from "@/lib/fresh-login";

// Hitung mundur 10 detik; batas tidak aktif diatur pengguna di menu Keamanan
const COUNTDOWN_SECONDS = 10;

// Lama animasi pembuka sampai pintu rumah terbuka
const SPLASH_MS = 1500;
// Batas tunggu muat halaman agar layar pembuka tidak pernah macet
const MAX_LOADING_MS = 10000;
// Lama animasi huruf masuk ke rumah setelah PIN benar
const MERGE_MS = 1900;
// Saat rumah mengetuk ke bawah (lihat ruma-tap di styles.css)
const TAP_SECONDS = 1.82;

// Daftar rute publik (tidak perlu penghitung waktu saat belum login)
const PUBLIC_PATHS = ["/", "/auth", "/gabung", "/reset-password"];

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Transform yang menempatkan logo tengah layar persis di atas logo halaman Masuk. */
function toTarget(logo: HTMLElement | null) {
  const target = document.querySelector("[data-ruma-target] svg")?.getBoundingClientRect();
  const from = logo?.getBoundingClientRect();
  if (!target?.width || !from?.width) return null;
  const dx = target.left + target.width / 2 - (from.left + from.width / 2);
  const dy = target.top + target.height / 2 - (from.top + from.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${target.width / from.width})`;
}

/** Latar oranye dipotong seukuran kartu oranye di halaman Masuk, agar logo tidak pernah ganti warna. */
function toCard() {
  const r = document.querySelector("[data-ruma-card]")?.getBoundingClientRect();
  if (!r) return "inset(0px round 0px)";
  return `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 24px)`;
}

export function InactivityGuard() {
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const isPublicPage = PUBLIC_PATHS.some((path) =>
    path === "/" ? currentPath === "/" : currentPath.startsWith(path)
  );

  // Pindah laman: saldo kembali tersembunyi sebelum laman baru tergambar
  useLayoutEffect(() => {
    hideBalances();
  }, [currentPath]);

  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [isAppClosed, setIsAppClosed] = useState(false);

  // Status interaksi capung terbangun
  const [isAwake, setIsAwake] = useState(false);

  // Status Keamanan PIN & Biometrik
  const [userId, setUserId] = useState<string>("");
  const [userName, setUserName] = useState<string>("");
  const [isPinActive, setIsPinActive] = useState(false);
  const [isBioSupported, setIsBioSupported] = useState(false);
  const [isBioActive, setIsBioActive] = useState(false);

  // State tampilan Keypad PIN
  const [showPinPad, setShowPinPad] = useState(false);
  const [pinInput, setPinInput] = useState<string>("");
  const [pinError, setPinError] = useState(false);
  const [verifyingPin, setVerifyingPin] = useState(false);

  const isGuardActive = isWarningOpen || isAppClosed;

  // Saat aplikasi baru dibuka: animasi logo dulu, lalu minta PIN bila sudah diatur
  const router = useRouter();
  // splash: animasi, bio: pindai Face ID sebelum PIN muncul, pin: minta PIN di layar yang sama, loading: menunggu halaman selesai dimuat
  const [startup, setStartup] = useState<"splash" | "bio" | "pin" | "loading" | "leave" | "enter" | "done">("splash");
  // leave: logo pindah ke layar Masuk; enter: logo kembali ke tengah setelah login
  const logoRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [fromLogin, setFromLogin] = useState(false);
  const isStartupPin = startup === "pin";
  // Layar pembuka masih terkunci (Face ID atau PIN)
  const isStartupLock = startup === "bio" || isStartupPin;
  const bioTriedRef = useRef(false);
  const [viaPin, setViaPin] = useState(false);
  const [mergeDone, setMergeDone] = useState(false);
  const isRouteLoading = useRouterState({ select: (s) => s.isLoading });
  const pendingData = useIsFetching({
    predicate: (q) => q.state.data === undefined && ["beranda", "keuangan"].includes(String(q.queryKey[0])),
  });
  const isPageBusy = isRouteLoading || pendingData > 0;
  const [confirmForgot, setConfirmForgot] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Baru saja login atau daftar: langsung masuk tanpa PIN
    const freshLogin = takeFreshLogin();
    const skipLock = freshLogin || ["/reset-password", "/gabung"].some((p) => window.location.pathname.startsWith(p));
    const lockAtStart = (id: string) => {
      const hasPin = hasPinRegistered(id);
      if (!hasPin && !hasBiometricRegistered(id)) return false;
      setUserId(id);
      setIsPinActive(hasPin);
      setIsBioActive(hasBiometricRegistered(id));
      setIsAppClosed(true);
      setIsAwake(true);
      // Face ID sudah diaktifkan di perangkat ini: pindai dulu, PIN jadi cadangan
      setStartup(hasBiometricRegistered(id) ? "bio" : "pin");
      return true;
    };
    const wait = new Promise((resolve) => setTimeout(resolve, SPLASH_MS));
    void Promise.all([supabase.auth.getSession(), wait])
      .then(([{ data }]) => {
        if (cancelled) return;
        const user = data.session?.user;
        if (user && !skipLock) {
          cachePinHash(user.id, user.user_metadata?.["pin_hash"]);
          if (lockAtStart(user.id)) return;
          // Tanpa PIN pun, aplikasi yang dibuka ulang mulai dari Beranda
          const path = window.location.pathname;
          if (path !== "/beranda" && !PUBLIC_PATHS.includes(path)) void router.navigate({ to: "/beranda", replace: true });
        }
        // Baru login (Google atau tautan email): animasi pembuka langsung disambung
        if (user && freshLogin) setViaPin(true);
        setStartup("loading");
      })
      .catch(() => {
        if (cancelled) return;
        // Login tidak terdeteksi: cukup animasi, tanpa PIN (halaman akun tetap butuh sesi)
        setStartup("loading");
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (startup !== "loading" || isPageBusy || (viaPin && !mergeDone)) return;
    // Jeda singkat: permintaan data bisa baru dimulai setelah halaman terpasang
    const leaving = !viaPin && !reducedMotion() && document.querySelector("[data-ruma-target]");
    const t = setTimeout(() => setStartup(leaving ? "leave" : "done"), 300);
    return () => clearTimeout(t);
  }, [startup, isPageBusy, viaPin, mergeDone]);

  // Login dari layar Masuk: logo berangkat dari posisinya di sana
  useEffect(() => {
    const onLogin = () => {
      setViaPin(false);
      setMergeDone(false);
      setFromLogin(true);
      setStartup("enter");
    };
    window.addEventListener(LOGIN_EVENT, onLogin);
    return () => window.removeEventListener(LOGIN_EVENT, onLogin);
  }, []);

  useLayoutEffect(() => {
    if (startup !== "leave" && startup !== "enter") return;
    const logo = logoRef.current;
    const away = reducedMotion() ? null : toTarget(logo);
    const root = document.documentElement;
    const next = startup === "leave" ? "done" : "loading";
    const finish = () => {
      if (startup === "enter") {
        setViaPin(true);
        // Penutup sama dengan setelah PIN: denting saat rumah mengetuk
        playChime(reducedMotion() ? 0 : TAP_SECONDS);
      }
      setStartup(next);
    };
    const overlay = overlayRef.current;
    if (!logo || !away || !overlay) return finish();
    const full = "inset(0px round 0px)";
    const leave = startup === "leave";
    root.setAttribute("data-ruma-flying", "");
    logo.style.transition = overlay.style.transition = "none";
    logo.style.transform = leave ? "" : away;
    overlay.style.clipPath = leave ? full : toCard();
    void logo.offsetWidth; // pasang posisi awal sebelum transisi
    const ease = `${LOGO_FLIGHT_MS}ms cubic-bezier(0.65, 0, 0.35, 1)`;
    logo.style.transition = `transform ${ease}`;
    overlay.style.transition = `clip-path ${ease}`;
    logo.style.transform = leave ? away : "";
    overlay.style.clipPath = leave ? toCard() : full;
    const t = setTimeout(finish, LOGO_FLIGHT_MS);
    return () => {
      clearTimeout(t);
      root.removeAttribute("data-ruma-flying");
    };
  }, [startup]);

  useEffect(() => {
    if (!viaPin) return;
    const t = setTimeout(() => setMergeDone(true), MERGE_MS);
    return () => clearTimeout(t);
  }, [viaPin]);

  useEffect(() => {
    if (startup !== "loading") return;
    const t = setTimeout(() => setStartup("done"), MAX_LOADING_MS);
    return () => clearTimeout(t);
  }, [startup]);

  // Lupa PIN: hapus PIN lalu keluar, sehingga masuk lagi wajib memakai akun
  const handleForgotPin = async () => {
    if (!confirmForgot) return setConfirmForgot(true);
    const { error } = await supabase.auth.updateUser({ data: { pin_hash: null } });
    if (error) return void toast.error("Belum bisa keluar. Periksa koneksi lalu coba lagi.");
    clearDeviceLocks();
    await supabase.auth.signOut();
    setIsAppClosed(false);
    setStartup("done");
    setConfirmForgot(false);
    resetPinEntry();
    await router.navigate({ to: "/", replace: true });
  };

  // Selaraskan warna area atas dengan lapisan redup atau layar terkunci
  // Selaraskan warna area atas & latar belakang dokumen agar iOS/Android membaca ulang warna header
  // Selaraskan warna status bar/header dengan status InactivityGuard
useEffect(() => {
  const themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  const root = document.documentElement;

  // Helper untuk membaca warna aktual kelas Tailwind (bg-lock, bg-terra, dll)
  const getTailwindColor = (className: string, fallback: string) => {
    const probe = document.createElement("div");
    probe.className = className;
    probe.style.display = "none";
    document.body.appendChild(probe);
    const rgb = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return rgb && rgb !== "rgba(0, 0, 0, 0)" ? rgb : fallback;
  };

  const defaultHeaderColor = getTailwindColor("bg-terra", "#C65A33");
  const lockColor = getTailwindColor("bg-lock", "#1C1917");

  if (!isGuardActive || isStartupLock) {
    root.removeAttribute("data-inactivity-active");
    if (themeMeta) themeMeta.content = defaultHeaderColor;
    return;
  }

  root.setAttribute("data-inactivity-active", isAppClosed ? "locked" : "countdown");

  // Saat layar terkunci penuh -> bg-lock
  // Saat pop-up countdown -> bg-lock (atau warna gelap redup agar senada dengan overlay bg-black/60)
  if (themeMeta) {
    themeMeta.content = lockColor;
  }

  return () => {
    root.removeAttribute("data-inactivity-active");
    if (themeMeta) {
      themeMeta.content = defaultHeaderColor;
    }
  };
}, [isGuardActive, isAppClosed, isStartupLock]);




  // Khusus Android: Kunci posisi layar HANYA saat aplikasi terkunci
  useEffect(() => {
    if (!isAppClosed) return;

    const viewportMeta = document.querySelector('meta[name="viewport"]');
    const originalContent = viewportMeta?.getAttribute("content") || "";

    if (viewportMeta && !originalContent.includes("interactive-widget")) {
      viewportMeta.setAttribute(
        "content",
        `${originalContent}, interactive-widget=overlays-content`
      );
    }

    return () => {
      if (viewportMeta) {
        viewportMeta.setAttribute("content", originalContent);
      }
    };
  }, [isAppClosed]);

  // Ref penanda agar timer latar belakang selalu stabil
  const idleTimerRef = useRef<any>(null);
  const countdownIntervalRef = useRef<any>(null);
  const isWarningOpenRef = useRef(false);
  const isAppClosedRef = useRef(false);

  useEffect(() => {
    isWarningOpenRef.current = isWarningOpen;
  }, [isWarningOpen]);

  useEffect(() => {
    isAppClosedRef.current = isAppClosed;
  }, [isAppClosed]);

  // Ambil profil pengguna & cek status PIN/Biometrik saat pertama kali dimuat
    const refreshSecurityState = async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user?.id) {
      setUserId(data.user.id);

      // Cari nama pengguna dari tabel anggota keluarga
      const { data: member } = await supabase
        .from("family_members")
        .select("name")
        .eq("user_id", data.user.id)
        .maybeSingle();

      const displayName =
        member?.name ||
        data.user.user_metadata?.["full_name"] ||
        data.user.user_metadata?.["name"] ||
        data.user.email?.split("@")[0] ||
        "Pengguna";

      setUserName(displayName);
      // Perangkat baru: salin PIN dari akun bila belum ada di perangkat ini
      const hasCloudPin = cachePinHash(data.user.id, data.user.user_metadata?.["pin_hash"]);
      setIsPinActive(hasCloudPin || hasPinRegistered(data.user.id));
      setIsBioActive(hasBiometricRegistered(data.user.id));
    }
    const bioAvail = await checkBiometricAvailability();
    setIsBioSupported(bioAvail);
  };


  useEffect(() => {
    refreshSecurityState();
  }, [currentPath]);

  // Fungsi getar ramah peramban
  const triggerHaptic = (pattern: number | number[]) => {
    try {
      if (typeof window !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Mengabaikan batasan peramban
    }
  };

  const pinRef = useRef("");
  const verifyingRef = useRef(false);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const resetPinEntry = () => {
    clearTimeout(errorTimerRef.current);
    pinRef.current = "";
    setPinInput("");
    setPinError(false);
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
    hideBalances();
    setIsWarningOpen(false);
    setIsAppClosed(true);
    setIsAwake(false); // Capung mulai dalam keadaan tidur
    setShowPinPad(false);
    resetPinEntry();
    setPinError(false);
    triggerHaptic([250]);

    await refreshSecurityState();
  };

  // Memulai hitung mundur 10 detik
  const startCountdown = () => {
    if (isAppClosedRef.current || isWarningOpenRef.current) return;
    // Tanpa PIN atau biometrik layar kunci tidak bisa dibuka, jadi jangan kunci.
    if (!hasPinRegistered("") && !hasBiometricRegistered("")) return;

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

  // Mengatur ulang hitungan diam saat ada aktivitas
  const resetIdleTimer = () => {
    if (isWarningOpenRef.current || isAppClosedRef.current || isPublicPage) return;

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, getAutoLockMs());
  };

  // Melanjutkan sesi dari pop-up countdown
  const handleContinueSession = () => {
    triggerHaptic(50);
    clearAllTimers();
    setIsWarningOpen(false);
    setSecondsLeft(COUNTDOWN_SECONDS);

    idleTimerRef.current = setTimeout(() => {
      startCountdown();
    }, getAutoLockMs());
  };

  // Bangunkan capung saat diketuk
  const handleWakeDragonfly = () => {
    if (!isAwake) {
      setIsAwake(true);
      triggerHaptic([40, 50, 40]);
    }
  };

  // Buka kunci langsung tanpa logout
  const unlockSuccessfully = () => {
    triggerHaptic([50]);
    setIsAppClosed(false);
    setIsAwake(false);
    setShowPinPad(false);
    resetPinEntry();
    setPinError(false);
    if (isStartupLock) {
      setViaPin(true);
      playChime(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : TAP_SECONDS);
      setStartup("loading");
      // Setelah PIN, selalu mulai dari Beranda
      void router.navigate({ to: "/beranda", replace: true });
    }
    else toast.success("Sesi dilanjutkan!");
    resetIdleTimer();
  };

  // Panggil Face ID sekali setelah animasi pembuka; gagal atau batal kembali ke PIN
  useEffect(() => {
    if (startup !== "bio" || !userId || bioTriedRef.current) return;
    bioTriedRef.current = true;
    void verifyBiometric(userId).then((ok) => {
      if (ok) unlockSuccessfully();
      else setStartup((s) => (s === "bio" ? "pin" : s));
    });
  }, [startup, userId]);

  // Verifikasi PIN 6 Digit
  // Ref menyimpan angka terbaru, sehingga ketukan yang sangat cepat tidak saling menimpa
  const handlePinDigit = async (digit: string) => {
    if (verifyingRef.current) return;
    // Mengetik lagi setelah PIN salah langsung memulai dari awal
    if (pinRef.current.length >= 6) resetPinEntry();
    triggerHaptic(20);

    const nextPin = pinRef.current + digit;
    pinRef.current = nextPin;
    setPinInput(nextPin);
    setPinError(false);
    if (nextPin.length < 6) return;

    verifyingRef.current = true;
    setVerifyingPin(true);
    // Jeda singkat: titik keenam terlihat dan jari sempat terangkat sebelum layar berganti
    const [valid] = await Promise.all([
      verifyPin(nextPin, userId),
      new Promise((resolve) => setTimeout(resolve, 150)),
    ]);
    verifyingRef.current = false;
    setVerifyingPin(false);

    if (valid) return unlockSuccessfully();
    triggerHaptic([80, 60, 80]);
    setPinError(true);
    toast.error("PIN salah, coba lagi.");
    errorTimerRef.current = setTimeout(resetPinEntry, 600);
  };

  const handlePinDelete = () => {
    if (verifyingRef.current) return;
    triggerHaptic(20);
    if (pinRef.current.length >= 6) return resetPinEntry();
    pinRef.current = pinRef.current.slice(0, -1);
    setPinInput(pinRef.current);
  };

  // Tombol bereaksi saat disentuh (bukan saat dilepas), jadi ketukan dua jari yang bertumpuk tetap terbaca.
  // onClick dengan detail 0 hanya berasal dari keyboard atau pembaca layar.
  const pressKey = (action: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) action(); },
    onPointerUp: primeChime,
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) action(); },
  });

  // Verifikasi Biometrik (Face ID / Sidik Jari)
  const handleBiometricUnlock = async () => {
    if (!userId || !isBioActive) return;
    primeChime();
    triggerHaptic(40);
    const success = await verifyBiometric(userId);
    if (success) {
      unlockSuccessfully();
    } else {
      toast.error("Verifikasi biometrik tidak cocok atau dibatalkan.");
    }
  };

  const renderPinPad = (filledDot: string, onBack?: () => void) => (
              <div className="w-full space-y-4 animate-in fade-in zoom-in-95 duration-200">
                {/* 6 Titik Indikator PIN */}
                <div className="flex justify-center items-center gap-3 py-1">
                  {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <div
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                        pinError
                          ? "bg-rose-500 border-rose-500 animate-shake"
                          : pinInput.length > idx
                          ? `${filledDot} scale-110 shadow-xs`
                          : "border-surface/40 bg-transparent"
                      }`}
                    />
                  ))}
                </div>

                {/* Papan Tombol Angka (3x4) */}
                <div className="grid grid-cols-3 gap-2 w-full max-w-[220px] sm:max-w-[260px] mx-auto touch-manipulation">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                    <button
                      key={num}
                      type="button"
                      {...pressKey(() => void handlePinDigit(num))}
                      className="h-11 sm:h-14 rounded-2xl bg-surface/10 hover:bg-surface/20 border border-surface/15 text-surface text-lg font-semibold active:bg-surface/30 transition-colors"
                    >
                      {num}
                    </button>
                  ))}

                  {/* Tombol Kembali ke Pilihan */}
                  {onBack ? (
                    <button type="button" onClick={onBack} aria-label="Kembali" className="h-11 sm:h-14 rounded-2xl flex items-center justify-center text-surface/60 hover:text-surface active:bg-surface/30 transition-colors">
                      <ArrowLeft size={18} />
                    </button>
                  ) : (
                    <span />
                  )}

                  {/* Digit 0 */}
                  <button
                    type="button"
                    {...pressKey(() => void handlePinDigit("0"))}
                    className="h-11 sm:h-14 rounded-2xl bg-surface/10 hover:bg-surface/20 border border-surface/15 text-surface text-lg font-semibold active:bg-surface/30 transition-colors"
                  >
                    0
                  </button>

                  {/* Tombol Hapus */}
                  <button
                    type="button"
                    {...pressKey(handlePinDelete)}
                    aria-label="Hapus"
                    className="h-11 sm:h-14 rounded-2xl flex items-center justify-center text-surface/60 hover:text-surface active:bg-surface/30 transition-colors"
                  >
                    <Delete size={18} />
                  </button>
                </div>
              </div>
  );

  // Listener sentuhan & aktivitas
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
      {startup !== "done" && (
        <div
          role={isStartupLock ? "dialog" : "status"}
          aria-label={isStartupPin ? "Masukkan PIN" : "Membuka Ruma"}
          ref={overlayRef}
          className={`fixed inset-0 z-[100000] overflow-y-auto overscroll-none bg-terra text-surface select-none ${startup === "leave" ? "pointer-events-none" : ""}`}
        >
          <div className="min-h-full flex flex-col items-center justify-center p-6 text-center">
            <div ref={logoRef}>
              <Wordmark animated={!fromLogin} merged={viaPin} className="h-14 sm:h-20" />
            </div>
            {startup === "bio" && (
              <div className="mt-8 space-y-2">
                <p role="status" className="flex items-center justify-center gap-2 text-[14px] font-medium">
                  <Fingerprint size={18} /> Memindai Face ID…
                </p>
                {/* Jalan keluar bila perangkat tidak memunculkan pemindai */}
                <button type="button" onClick={() => setStartup("pin")} className="text-[12px] text-surface/80 hover:text-surface py-2 px-3">
                  {isPinActive ? "Pakai PIN" : "Buka pilihan lain"}
                </button>
              </div>
            )}
            {/* PIN muncul di bawah logo, pada layar yang sama */}
            <div className={`grid w-full max-w-[260px] transition-all duration-500 ${isStartupPin ? "grid-rows-[1fr] opacity-100 mt-8" : "grid-rows-[0fr] opacity-0 pointer-events-none"}`}>
              <div className="overflow-hidden">
                {(isStartupPin || viaPin) && (
                  <div className="space-y-3">
                    <p className="text-[14px] font-medium">Masukkan PIN</p>
                    {isPinActive && renderPinPad("bg-surface border-surface")}
                    {isBioSupported && isBioActive && (
                      <button type="button" onClick={handleBiometricUnlock} className="mx-auto flex items-center gap-2 h-11 px-4 rounded-full bg-surface/15 text-[13px] font-medium">
                        <Fingerprint size={18} /> Face ID / Jari
                      </button>
                    )}
                    <button type="button" onClick={handleForgotPin} className="text-[12px] text-surface/80 hover:text-surface py-2 px-3">
                      {confirmForgot ? "Ketuk lagi untuk keluar dan hapus PIN" : "Lupa PIN? Keluar akun"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* LAYAR CAPUNG: TAMPILAN TERKUNCI (SESI TETAP ADA)              */}
      {/* ============================================================== */}
      {isAppClosed && !isStartupLock && (
        <div className="inactivity-screen fixed inset-0 min-h-[100dvh] w-full overflow-hidden overscroll-none z-[99999] bg-lock text-surface flex flex-col items-center justify-center p-6 text-center select-none">
          {/* Ilustrasi Capung Interaktif (100% Persis Tanpa Diubah) */}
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
          <p className="text-[13px] font-medium text-surface/80 mt-1.5 max-w-[280px] truncate">
            {userName || "Sesi diamankan demi privasi data keluarga"}
          </p>

          {/* AREA INTERAKSI: BUKA KUNCI DENGAN PIN / BIOMETRIK */}
          <div className="w-full max-w-[260px] mt-6 min-h-[120px] flex flex-col items-center justify-center">
            {!isAwake ? (
              // Petunjuk saat capung masih tidur
              <p className="text-[12px] text-surface/60 tracking-wide animate-pulse cursor-pointer hover:text-surface transition-colors py-2">
                Ketuk capung untuk melanjutkan
              </p>
            ) : !showPinPad ? (
              // MENU 2 TOMBOL: INPUT PIN & BIOMETRIK
              <div className="w-full space-y-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Tombol Masukkan PIN */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(40);
                      setShowPinPad(true);
                    }}
                    className="h-14 rounded-2xl bg-surface/10 hover:bg-surface/20 border border-surface/20 text-surface flex flex-col items-center justify-center gap-1 active:scale-95 transition-all"
                  >
                    <KeyRound size={20} className="text-terra" />
                    <span className="text-[12px] font-medium">Buka via PIN</span>
                  </button>

                  {/* Tombol Biometrik: Otomatis Terkunci jika tidak didukung/belum daftar */}
                  <button
                    type="button"
                    disabled={!isBioSupported || !isBioActive}
                    onClick={handleBiometricUnlock}
                    className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all ${
                      isBioSupported && isBioActive
                        ? "bg-surface/10 hover:bg-surface/20 border-surface/20 text-surface active:scale-95 cursor-pointer"
                        : "bg-surface/5 border-surface/10 text-surface/30 cursor-not-allowed opacity-40"
                    }`}
                  >
                    <Fingerprint
                      size={20}
                      className={isBioSupported && isBioActive ? "text-terra" : "text-surface/20"}
                    />
                    <span className="text-[12px] font-medium">
                      {!isBioSupported
                        ? "Sensor Nihil"
                        : isBioActive
                        ? "Face ID / Jari"
                        : "Terkunci"}
                    </span>
                  </button>
                </div>

                {!isPinActive && (
                  <p className="text-[10px] text-sand/60">
                    Atur PIN Anda di Pengaturan profil untuk perlindungan optimal.
                  </p>
                )}
              </div>
            ) : (
              // TAMPILAN KEYPAD ANGKA 6 DIGIT MINIMALIS
              renderPinPad("bg-terra border-terra", () => {
                triggerHaptic(20);
                setShowPinPad(false);
                resetPinEntry();
                setPinError(false);
              })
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
