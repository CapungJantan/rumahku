const KEY = "rumahku:baru-login";
// Dibaca saat modul dimuat, sebelum token di alamat dibersihkan oleh klien login
const fromAuthLink = typeof window !== "undefined" && /[#?&](access_token|code)=/.test(window.location.href);

/** Panggil sebelum login yang memuat ulang halaman (Google). */
export function markFreshLogin() {
  try { sessionStorage.setItem(KEY, "1"); } catch { /* paling buruk PIN diminta sekali */ }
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
