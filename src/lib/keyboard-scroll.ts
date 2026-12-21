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
    const scroller: HTMLElement | Window = container ?? window;
    // Posisi kursor dicatat sebelum kotak bergeser, lalu dipasang lagi setelah geseran selesai.
    const caret = readCaret(targetEl);
    scroller.scrollBy({ top: delta, behavior: "smooth" });
    if (!caret) return;
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallback);
      scroller.removeEventListener("scrollend", settle);
      requestAnimationFrame(() => restoreCaret(targetEl, caret));
    };
    const fallback = window.setTimeout(settle, SCROLL_SETTLE_MS);
    scroller.addEventListener("scrollend", settle);
  }, 60);
}

/** Batas tunggu sampai geseran halus dianggap selesai, untuk browser tanpa event scrollend. */
const SCROLL_SETTLE_MS = 400;

type Caret = { start: number; end: number; value: string };

function readCaret(el: HTMLElement): Caret | null {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return null;
  try {
    const { selectionStart: start, selectionEnd: end } = el;
    return start === null || end === null ? null : { start, end, value: el.value };
  } catch {
    return null;
  }
}

/** Kursor dikunci ulang hanya bila kolom masih aktif dan isinya belum berubah selama geseran. */
function restoreCaret(el: HTMLElement, caret: Caret) {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  if (document.activeElement !== el || el.value !== caret.value) return;
  try {
    el.setSelectionRange(caret.start, caret.end);
  } catch {
    // Kolom tanpa dukungan posisi kursor dibiarkan apa adanya.
  }
}
