const KEY = "rumahku:baru-login";
// Dibaca saat modul dimuat, sebelum token di alamat dibersihkan oleh klien login
const fromAuthLink = typeof window !== "undefined" && /[#?&](access_token|code)=/.test(window.location.href);

/** Panggil sebelum login yang memuat ulang halaman (Google). */
export function markFreshLogin() {
  try { sessionStorage.setItem(KEY, "1"); } catch { /* paling buruk PIN diminta sekali */ }
}

export const LOGIN_EVENT = "ruma:login";
/** Lama logo berpindah antara layar Masuk dan tengah layar */
export const LOGO_FLIGHT_MS = 600;

/** Login tanpa muat ulang: mulai animasi sambungan. Mengembalikan jeda sebelum pindah halaman. */
export function announceLogin(): number {
  takeFreshLogin();
  window.dispatchEvent(new Event(LOGIN_EVENT));
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : LOGO_FLIGHT_MS;
}

/** True bila halaman ini terbuka karena pengguna baru saja login. Tandanya sekali pakai. */
export function takeFreshLogin() {
  try {
    const marked = sessionStorage.getItem(KEY) === "1";
    sessionStorage.removeItem(KEY);
    return marked || fromAuthLink;
  } catch {
    return fromAuthLink;
  }
}
