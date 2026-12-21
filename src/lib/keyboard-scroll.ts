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

/** Area yang sedang diberi ruang gulir tambahan, beserta tinggi asli lembarnya. */
let spaced: { el: HTMLElement; naturalHeight: number | null } | null = null;

/** Mengembalikan halaman atau lembar ke ukuran aslinya setelah keyboard ditutup. */
export function releaseKeyboardSpace() {
  if (!spaced) return;
  const { el, naturalHeight } = spaced;
  spaced = null;
  el.removeAttribute(SPACE_ATTR);
  el.style.removeProperty(SPACE_VAR);
  if (naturalHeight !== null) el.style.removeProperty("height");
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
  const keyboardHeight = Math.max(0, window.innerHeight - keyboardTop);

  const sheet = field.closest<HTMLElement>(`[${SCROLL_ROOT_ATTR}]`);
  const root = sheet ?? document.body;
  if (spaced && spaced.el !== root) releaseKeyboardSpace();
  if (!spaced) {
    // Tinggi asli diukur sebelum ruang gulir ditambahkan, supaya lembar tidak membesar.
    spaced = { el: root, naturalHeight: sheet ? sheet.getBoundingClientRect().height : null };
  }
  root.style.setProperty(SPACE_VAR, `${Math.ceil(keyboardHeight)}px`);
  root.setAttribute(SPACE_ATTR, "");

  let visibleTop = HEADER_GAP;
  if (sheet) {
    const headerHeight = sheet.querySelector<HTMLElement>(":scope > .sticky")?.offsetHeight ?? 0;
    const height = sheetHeightForKeyboard({
      current: spaced.naturalHeight ?? 0,
      keyboardHeight,
      headerHeight,
      fieldHeight: field.getBoundingClientRect().height,
    });
    sheet.style.height = `${height}px`;
    visibleTop = sheet.getBoundingClientRect().top + headerHeight + HEADER_GAP;
  } else {
    for (const bar of document.querySelectorAll<HTMLElement>(`[${TOP_BAR_ATTR}]`)) {
      const rect = bar.getBoundingClientRect();
      if (rect.height > 0 && rect.top <= 0) visibleTop = Math.max(visibleTop, rect.bottom + HEADER_GAP);
    }
  }

  const rect = field.getBoundingClientRect();
  let remaining = keyboardScrollDelta({
    fieldTop: rect.top,
    fieldBottom: rect.bottom,
    keyboardTop,
    visibleTop,
  });
  if (Math.abs(remaining) < 1) return;

  // Daftar gulir di dalam lembar dipakai lebih dulu; sisanya ditanggung lembar atau halaman.
  for (let node = field.parentElement; node && node !== root && node !== document.body; node = node.parentElement) {
    if (!isScrollable(node)) continue;
    const before = node.scrollTop;
    node.scrollTop = before + remaining;
    remaining -= node.scrollTop - before;
    if (Math.abs(remaining) < 1) return;
  }
  if (sheet) sheet.scrollTop += remaining;
  else window.scrollBy(0, remaining);
}
