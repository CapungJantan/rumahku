/** Jarak kolom isian dari tepi atas custom keyboard (px). */
export const KEYBOARD_GAP = 16;
/** Penanda elemen custom keyboard, dipakai untuk mengukur tinggi aslinya. */
export const KEYBOARD_ATTR = "data-custom-keyboard";
/** Penanda area gulir lembar isian (Sheet); halaman biasa digulir lewat jendela. */
export const SCROLL_ROOT_ATTR = "data-kb-scroll";
/** Penanda bilah atas aplikasi yang menutupi bagian atas halaman. */
export const TOP_BAR_ATTR = "data-kb-top";

const HEADER_GAP = 8;
/** Bagian kolom tinggi (mis. kotak cerita) yang dijamin terlihat di atas keyboard. */
const MAX_FIELD_ROOM = 160;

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

/**
 * Tinggi lembar isian selama keyboard terbuka.
 */
export function sheetHeightForKeyboard(p: {
  current: number;
  keyboardHeight: number;
  headerHeight: number;
  fieldHeight: number;
}): number {
  const needed =
    p.keyboardHeight + p.headerHeight + HEADER_GAP + Math.min(p.fieldHeight, MAX_FIELD_ROOM) + KEYBOARD_GAP;
  return Math.ceil(Math.max(p.current, needed));
}

let activeSheet: HTMLElement | null = null;
let originalPaddingBottom = "";

/**
 * Mengembalikan padding lembar ke kondisi semula saat keyboard ditutup.
 */
export function releaseKeyboardSpace() {
  if (activeSheet) {
    activeSheet.style.paddingBottom = originalPaddingBottom;
    activeSheet = null;
    originalPaddingBottom = "";
  }
}

function isScrollable(node: HTMLElement) {
  if (node.scrollHeight <= node.clientHeight) return false;
  const overflow = getComputedStyle(node).overflowY;
  return overflow === "auto" || overflow === "scroll";
}

/**
 * Menata lembar untuk kolom yang sedang diisi:
 * - Hanya menggulir kontainer Sheet internal, tanpa pernah menggulir window/layar utama.
 * - Header atas tetap freeze dan tidak akan bergoyang atau memantul (bouncing).
 */
export function arrangeForKeyboard(field: HTMLElement) {
  const keyboard = document.querySelector<HTMLElement>(`[${KEYBOARD_ATTR}]`);
  if (!keyboard || !field.isConnected) return;
  const keyboardTop = keyboard.getBoundingClientRect().top;
  const keyboardHeight = Math.max(0, window.innerHeight - keyboardTop);

  const sheet = field.closest<HTMLElement>(`[${SCROLL_ROOT_ATTR}]`);

  if (activeSheet && activeSheet !== sheet) {
    releaseKeyboardSpace();
  }

  if (sheet) {
    if (!activeSheet) {
      activeSheet = sheet;
      originalPaddingBottom = sheet.style.paddingBottom || "";
    }
    // Sediakan ruang ekstra di bawah lembar setinggi keyboard agar kolom bawah dapat di-scroll
    sheet.style.paddingBottom = `${Math.ceil(keyboardHeight + KEYBOARD_GAP)}px`;
  }

  const headerHeight = sheet?.querySelector<HTMLElement>(":scope > .sticky")?.offsetHeight ?? 0;
  const visibleTop = (sheet?.getBoundingClientRect().top ?? 0) + headerHeight + HEADER_GAP;

  const rect = field.getBoundingClientRect();
  let remaining = keyboardScrollDelta({
    fieldTop: rect.top,
    fieldBottom: rect.bottom,
    keyboardTop,
    visibleTop,
  });

  if (Math.abs(remaining) < 1) return;

  // Gulir elemen pembungkus scroll di dalam lembar terlebih dahulu jika ada
  for (let node = field.parentElement; node && node !== sheet && node !== document.body; node = node.parentElement) {
    if (!isScrollable(node)) continue;
    const before = node.scrollTop;
    node.scrollTop = before + remaining;
    remaining -= node.scrollTop - before;
    if (Math.abs(remaining) < 1) return;
  }

  // Gulir isi Sheet secara instan tanpa animasi slide/bouncing
  if (sheet) {
    sheet.scrollTop += remaining;
  }
  // Catatan: window.scrollBy sengaja ditiadakan agar window dan Header atas tetap 100% diam.
}
