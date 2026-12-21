/** Jarak kolom isian dari tepi atas custom keyboard (px). */
export const KEYBOARD_GAP = 16;
/** Penanda elemen custom keyboard, dipakai untuk mengukur tinggi aslinya. */
export const KEYBOARD_ATTR = "data-custom-keyboard";
/** Penanda area gulir lembar isian (Sheet); halaman biasa digulir lewat jendela. */
export const SCROLL_ROOT_ATTR = "data-kb-scroll";
/** Penanda bilah atas aplikasi yang menutupi bagian atas halaman. */
export const TOP_BAR_ATTR = "data-kb-top";

const SPACE_ATTR = "data-kb-space";
const SPACE_VAR = "--kb-space";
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
 * Tinggi lembar isian selama keyboard terbuka. Lembar tidak ikut membesar; hanya lembar
 * yang terlalu pendek dinaikkan secukupnya agar satu kolom muat di antara judul dan keyboard.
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

let activeLiftedBox: HTMLElement | null = null;

export function releaseKeyboardSpace() {
  if (activeLiftedBox) {
    activeLiftedBox.style.transform = "";
    activeLiftedBox.style.transition = "";
    activeLiftedBox.style.zIndex = "";
    activeLiftedBox.style.position = "";
    activeLiftedBox = null;
  }
}

function isScrollable(node: HTMLElement) {
  if (node.scrollHeight <= node.clientHeight) return false;
  const overflow = getComputedStyle(node).overflowY;
  return overflow === "auto" || overflow === "scroll";
}

/**
 * Menata halaman untuk kolom yang sedang diisi, dalam satu langkah tanpa jeda:
 * ruang gulir disediakan setinggi keyboard, lalu kolom digeser hanya bila tertutup.
 */
export function arrangeForKeyboard(field: HTMLElement) {
  const keyboard = document.querySelector<HTMLElement>(`[${KEYBOARD_ATTR}]`);
  if (!keyboard || !field.isConnected) return;

  const keyboardTop = keyboard.getBoundingClientRect().top;
  const safeBottom = keyboardTop - KEYBOARD_GAP;

  // Cari kotak pembungkus input (label / container kartu)
  const box = field.closest<HTMLElement>("label") ?? field.parentElement ?? field;

  // Jika sebelumnya ada kotak lain yang terangkat, kembalikan dulu
  if (activeLiftedBox && activeLiftedBox !== box) {
    releaseKeyboardSpace();
  }

  const rect = box.getBoundingClientRect();

  // 1. Jika kotak input sudah berada aman di atas keyboard (seperti di Anggaran), DIAM TOTAL
  if (rect.bottom <= safeBottom) {
    return;
  }

  // 2. Hanya jika posisinya tertutup keyboard, angkat HANYA kotak ini secukupnya
  const delta = Math.ceil(rect.bottom - safeBottom);
  box.style.position = "relative";
  box.style.zIndex = "30";
  box.style.transition = "transform 180ms cubic-bezier(0.16, 1, 0.3, 1)";
  box.style.transform = `translateY(-${delta}px)`;

  activeLiftedBox = box;
}
