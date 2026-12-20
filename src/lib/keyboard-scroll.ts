/** Jarak kolom isian dari tepi atas custom keyboard (px). */
export const KEYBOARD_GAP = 16;
/** Ruang gulir tambahan di bawah formulir selama custom keyboard terbuka. */
export const KEYBOARD_FORM_PADDING = "240px";
/** Penanda elemen custom keyboard, dipakai untuk mengukur tinggi aslinya. */
export const KEYBOARD_ATTR = "data-custom-keyboard";

const FALLBACK_KEYBOARD_HEIGHT = 290;
const HEADER_GAP = 8;

/**
 * Jarak gulir yang dibutuhkan agar kolom terlihat di atas keyboard.
 * 0 berarti kolom sudah terlihat dan tidak perlu digeser sama sekali.
 */
export function keyboardScrollDelta(p: {
  fieldTop: number;
  fieldBottom: number;
  keyboardTop: number;
  visibleTop: number;
  gap?: number;
}): number {
  const limit = p.keyboardTop - (p.gap ?? KEYBOARD_GAP);
  if (p.fieldBottom > limit) {
    // Geser secukupnya saja, dan jangan sampai kolom terdorong ke balik judul.
    return Math.max(0, Math.min(p.fieldBottom - limit, p.fieldTop - p.visibleTop));
  }
  if (p.fieldTop < p.visibleTop) return p.fieldTop - p.visibleTop;
  return 0;
}

/** Menggeser kolom hanya bila tertutup custom keyboard (atau judul sheet). */
export function scrollFieldAboveKeyboard(targetEl: HTMLElement | null | undefined) {
  if (!targetEl) return;
  // Tunggu keyboard dan ruang gulir formulir selesai dirender.
  window.setTimeout(() => {
    if (!targetEl.isConnected) return;
    const rect = targetEl.getBoundingClientRect();
    const keyboard = document.querySelector<HTMLElement>(`[${KEYBOARD_ATTR}]`);
    const keyboardTop = keyboard
      ? keyboard.getBoundingClientRect().top
      : window.innerHeight - FALLBACK_KEYBOARD_HEIGHT;

    const container = targetEl.closest<HTMLElement>(".overflow-y-auto");
    const header = container?.querySelector<HTMLElement>(":scope > .sticky");
    const visibleTop =
      (container ? container.getBoundingClientRect().top : 0) +
      (header ? header.offsetHeight : 0) +
      HEADER_GAP;

    const delta = keyboardScrollDelta({
      fieldTop: rect.top,
      fieldBottom: rect.bottom,
      keyboardTop,
      visibleTop,
    });
    if (delta === 0) return;
    
    // SESUDAHNYA:
    (container ?? window).scrollBy({ top: delta, behavior: "smooth" });

// Sinkronisasi ulang posisi kursor setelah pergeseran selesai
    window.setTimeout(() => {
      if (targetEl.isConnected && document.activeElement === targetEl && "setSelectionRange" in targetEl) {
        const input = targetEl as HTMLInputElement | HTMLTextAreaElement;
        const pos = input.selectionStart ?? input.value.length;
        try {
          input.setSelectionRange(pos, pos);
        } catch {
      // Abaikan bila tipe kolom tidak mendukung setSelectionRange
        }
      }
    }, 320); // 320ms sesuai durasi smooth scroll
  }, 60);
}
