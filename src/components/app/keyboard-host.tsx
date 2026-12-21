import { useCallback, useEffect, useRef, useState } from "react";
import { CustomKeyboard, type KeyboardMode } from "./custom-keyboard";
import { KEYBOARD_ATTR, scrollFieldAboveKeyboard } from "@/lib/keyboard-scroll";
import { caretAfterReformat, deleteStart, nextFieldValue } from "@/lib/keyboard-edit";

type Field = HTMLInputElement | HTMLTextAreaElement;

const TEXT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number", ""]);
const NUMERIC_MODES = new Set(["numeric", "decimal", "tel"]);
/** Tambahkan atribut ini pada kolom (atau pembungkusnya) yang harus memakai keyboard bawaan. */
const NATIVE_ATTR = "data-native-keyboard";
const MODE_ATTR = "data-kb-mode";
const SPACE_ATTR = "data-kb-space";
const TYPE_ATTR = "data-kb-type";
/** Jenis kolom yang tidak mengizinkan posisi kursor dibaca atau diatur. */
const NO_CARET_TYPES = new Set(["email", "number", "url"]);

/** Selama diketik, kolom dijadikan teks biasa supaya kursor bisa ditempatkan di mana saja. */
function enableCaret(el: Field) {
  if (el instanceof HTMLInputElement && NO_CARET_TYPES.has(el.type)) {
    el.setAttribute(TYPE_ATTR, el.type);
    el.type = "text";
  }
}

/** Mengembalikan jenis asli kolom (mis. email) agar pemeriksaan isian tetap berlaku. */
function restoreType(node: EventTarget | null) {
  if (!(node instanceof HTMLInputElement)) return;
  const original = node.getAttribute(TYPE_ATTR);
  if (!original) return;
  node.removeAttribute(TYPE_ATTR);
  node.type = original;
}

function setCaret(el: Field, caret: number) {
  try {
    el.setSelectionRange(caret, caret);
  } catch {
    // Kolom tanpa dukungan posisi kursor dibiarkan apa adanya.
  }
}

function toField(node: EventTarget | null): Field | null {
  if (node instanceof HTMLTextAreaElement) {
    return node.disabled || node.readOnly || node.closest(`[${NATIVE_ATTR}]`) ? null : node;
  }
  if (!(node instanceof HTMLInputElement)) return null;
  if (!TEXT_TYPES.has(node.type) || node.disabled || node.readOnly) return null;
  return node.closest(`[${NATIVE_ATTR}]`) ? null : node;
}

function fieldFromPointer(node: EventTarget | null): Field | null {
  if (!(node instanceof Element)) return null;
  const direct = node.closest("input, textarea");
  if (direct) return toField(direct);
  if (node.closest("button, select, a")) return null;
  return toField(node.closest("label")?.control ?? null);
}

/** Mematikan keyboard bawaan perangkat untuk kolom ini. True bila baru saja dimatikan. */
function silenceNativeKeyboard(el: Field): boolean {
  if (!el.hasAttribute(MODE_ATTR)) {
    const numeric =
      NUMERIC_MODES.has(el.getAttribute("inputmode") ?? "") ||
      (el instanceof HTMLInputElement && (el.type === "number" || el.type === "tel"));
    el.setAttribute(MODE_ATTR, numeric ? "numeric" : "text");
  }
  enableCaret(el);
  if (el.getAttribute("inputmode") === "none") return false;
  el.setAttribute("inputmode", "none");
  return true;
}

function fieldTitle(el: Field): string {
  const label = el.closest("label")?.querySelector("span")?.textContent;
  return (el.getAttribute("aria-label") || label || el.placeholder || "Input").trim();
}

function writeValue(el: Field, value: string, caret: number) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  // Formulir bisa menata ulang isinya (mis. titik ribuan); kursor mengikuti hasil akhirnya.
  const place = () => {
    if (!el.isConnected) return;
    // Formulir mengembalikan jenis asli kolom (mis. email) saat isinya berubah; jadikan teks lagi agar kursor tetap bisa diatur.
    enableCaret(el);
    setCaret(el, caretAfterReformat(value, caret, el.value));
  };
  place();
  queueMicrotask(place);
}

/**
 * Satu custom keyboard untuk seluruh aplikasi. Keyboard bawaan perangkat dimatikan,
 * sehingga ukuran layar tidak berubah dan tampilan tidak bergeser saat mengetik.
 */
export function KeyboardHost() {
  const [field, setField] = useState<Field | null>(null);
  const [, refresh] = useState(0);
  const fieldRef = useRef<Field | null>(null);
  const shownRef = useRef("");
  const spaceRef = useRef<HTMLElement | null>(null);
  const spaceTimer = useRef<number | undefined>(undefined);
  const openCount = useRef(0);
  /** Kolom yang disentuh langsung; kursornya ditempatkan browser di titik sentuh. */
  const touchedRef = useRef<Field | null>(null);

  const close = useCallback((blur: boolean) => {
    const el = fieldRef.current;
    if (!el) return;
    fieldRef.current = null;
    setField(null);
    // Ruang gulir dilepas belakangan agar tombol yang sedang ditekan tidak bergeser.
    window.clearTimeout(spaceTimer.current);
    spaceTimer.current = window.setTimeout(() => {
      spaceRef.current?.removeAttribute(SPACE_ATTR);
      spaceRef.current = null;
    }, 300);
    if (blur && document.activeElement === el) el.blur();
  }, []);

  const open = useCallback((el: Field) => {
    if (fieldRef.current === el) return;
    window.clearTimeout(spaceTimer.current);
    const container = el.closest<HTMLElement>(".overflow-y-auto") ?? document.body;
    if (spaceRef.current !== container) {
      spaceRef.current?.removeAttribute(SPACE_ATTR);
      container.setAttribute(SPACE_ATTR, "");
      spaceRef.current = container;
    }
    fieldRef.current = el;
    // Isi kolom baru dipakai seketika, tanpa sisa dari kolom sebelumnya.
    shownRef.current = el.value;
    // Kolom yang aktif tanpa disentuh langsung (lewat label atau otomatis) mulai dari akhir isinya.
    if (touchedRef.current !== el) {
      const end = el.value.length;
      setCaret(el, end);
      // Dipasang lagi setelah browser selesai menggambar, supaya kursor tidak tertinggal di luar kolom.
      requestAnimationFrame(() => {
        if (fieldRef.current === el && document.activeElement === el && el.value.length === end) setCaret(el, end);
      });
    }
    openCount.current += 1;
    setField(el);
    scrollFieldAboveKeyboard(el);
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest(`[${KEYBOARD_ATTR}]`)) return;
      const el = fieldFromPointer(target);
      touchedRef.current = el && target instanceof Node && el.contains(target) ? el : null;
      if (el) {
        // Dimatikan sebelum kolom aktif, supaya keyboard bawaan tidak sempat muncul.
        silenceNativeKeyboard(el);
        if (document.activeElement === el) open(el);
        return;
      }
      close(true);
    };
    const onFocusIn = (e: FocusEvent) => {
      const el = toField(e.target);
      if (!el) return;
      if (silenceNativeKeyboard(el)) {
        // Kolom aktif tanpa disentuh (fokus otomatis): aktifkan ulang agar keyboard bawaan tertutup.
        el.blur();
        el.focus({ preventScroll: true });
        return;
      }
      open(el);
    };
    const onFocusOut = (e: FocusEvent) => {
      restoreType(e.target);
      if (e.target !== fieldRef.current) return;
      const next = e.relatedTarget;
      if (next instanceof Element && next.closest(`[${KEYBOARD_ATTR}]`)) return;
      if (!toField(next)) close(false);
    };
    const onInput = (e: Event) => {
      if (e.target === fieldRef.current) refresh((n) => n + 1);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    document.addEventListener("input", onInput, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.removeEventListener("input", onInput, true);
      window.clearTimeout(spaceTimer.current);
      spaceRef.current?.removeAttribute(SPACE_ATTR);
    };
  }, [open, close]);

  // Tutup keyboard bila kolomnya hilang dari layar (mis. lembar isian ditutup).
  useEffect(() => {
    if (!field) return;
    const id = window.setInterval(() => {
      if (!field.isConnected) close(false);
    }, 400);
    return () => window.clearInterval(id);
  }, [field, close]);

  const onChange = useCallback((next: string) => {
    const el = fieldRef.current;
    if (!el || !el.isConnected) return;
    let start: number | null = null;
    let end: number | null = null;
    try {
      start = el.selectionStart;
      end = el.selectionEnd;
    } catch {
      // Tanpa posisi kursor, ketikan ditambahkan di akhir.
    }
    const numeric = el.getAttribute(MODE_ATTR) === "numeric";
    if (numeric && start !== null && start === end && next.length < shownRef.current.length) {
      // Hapus melewati titik pemisah supaya angka di depannya yang terhapus.
      start = end = deleteStart(el.value, start);
    }
    const edit = nextFieldValue({
      current: el.value,
      shown: shownRef.current,
      next,
      start,
      end,
      maxLength: el.maxLength,
    });
    if (edit) writeValue(el, edit.value, edit.caret);
    refresh((n) => n + 1);
  }, []);

  const onClose = useCallback(() => close(true), [close]);

  const shown = field?.isConnected ? field.value : "";
  shownRef.current = shown;
  const mode: KeyboardMode = field?.getAttribute(MODE_ATTR) === "numeric" ? "numeric" : "text";

  return (
    <CustomKeyboard
      // Setiap kolom mulai dari susunan tombol awalnya.
      key={openCount.current}
      open={field !== null}
      mode={mode}
      value={shown}
      title={field ? fieldTitle(field) : ""}
      onChange={onChange}
      onClose={onClose}
    />
  );
}
