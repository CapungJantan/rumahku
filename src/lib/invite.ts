// Disimpan di localStorage agar tetap ada bila tautan konfirmasi email dibuka di tab baru.
const KEY = "rumahku-invite";

export function saveInvite(code: string) {
  try {
    localStorage.setItem(KEY, code.toUpperCase());
  } catch {
    /* penyimpanan diblokir: kode bisa diketik manual */
  }
}

export function readInvite(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function clearInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* tidak ada yang perlu dihapus */
  }
}
