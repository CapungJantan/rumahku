/** Sama dengan kondisi layar penutup "Mohon Putar Perangkat Anda". */
export const LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 550px)";

/**
 * Saat HP miring, halaman di balik layar penutup disusun ulang dan posisi gulirnya bergeser.
 * Simpan posisi terakhir saat tegak, lalu kembalikan setelah HP ditegakkan lagi.
 */
export function keepScrollAcrossRotation(win: Window = window) {
  const landscape = win.matchMedia?.(LANDSCAPE_QUERY);
  if (!landscape?.addEventListener) return () => {};
  let top = win.scrollY;
  let frame = 0;
  let restoring = false;
  const remember = () => {
    if (!landscape.matches && !restoring) top = win.scrollY;
  };
  const onChange = () => {
    win.cancelAnimationFrame(frame);
    restoring = !landscape.matches;
    if (!restoring) return;
    // Tunggu dua frame agar tata letak tegak selesai dihitung.
    frame = win.requestAnimationFrame(() => {
      frame = win.requestAnimationFrame(() => {
        win.scrollTo({ left: 0, top, behavior: "instant" });
        restoring = false;
      });
    });
  };
  win.addEventListener("scroll", remember, { passive: true });
  landscape.addEventListener("change", onChange);
  return () => {
    win.cancelAnimationFrame(frame);
    win.removeEventListener("scroll", remember);
    landscape.removeEventListener("change", onChange);
  };
}
