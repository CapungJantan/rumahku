/** Jarak standar kolom isian dari tepi atas custom keyboard (px). */
export const KEYBOARD_GAP = 16;
/** Penanda elemen custom keyboard, dipakai untuk mengukur tinggi aslinya. */
export const KEYBOARD_ATTR = "data-custom-keyboard";
/** Penanda area lembar isian (Sheet). */
export const SCROLL_ROOT_ATTR = "data-kb-scroll";
/** Penanda bilah atas aplikasi. */
export const TOP_BAR_ATTR = "data-kb-top";

const HEADER_GAP = 8;
const MAX_FIELD_ROOM = 160;

/**
 * Perhitungan jarak gulir pembantu (tetap dipertahankan untuk kompatibilitas fungsi & pengujian).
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
    return Math.max(0, Math.min(p.fieldBottom - limit, p.fieldTop - p.visibleTop));
  }
  if (p.fieldTop < p.visibleTop) return p.fieldTop - p.visibleTop;
  return 0;
}

/**
 * Perhitungan tinggi lembar pembantu (tetap dipertahankan untuk kompatibilitas).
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

/**
 * Mode melayang murni: tidak ada ruang atau transformasi yang perlu di-reset saat keyboard ditutup.
 */
export function releaseKeyboardSpace() {
  // Diam total: tidak ada elemen yang dipindahkan atau diubah.
}

/**
 * Mode melayang murni:
 * Keyboard muncul sebagai kartu melayang di atas konten.
 * Semua kotak dan header di baliknya DIAM TOTAL tanpa pergeseran atau efek bouncing.
 */
export function arrangeForKeyboard(_field: HTMLElement) {
  // Diam total: tidak menggeser window, sheet, ataupun kotak isian.
}
