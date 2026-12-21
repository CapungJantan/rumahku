import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CustomKeyboard, type KeyboardMode } from "./custom-keyboard";
import { KEYBOARD_ATTR, arrangeForKeyboard, releaseKeyboardSpace } from "@/lib/keyboard-scroll";
import { caretAfterReformat, deleteStart, nextFieldValue } from "@/lib/keyboard-edit";

type Field = HTMLInputElement | HTMLTextAreaElement;

const TEXT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number", ""]);
const NUMERIC_MODES = new Set(["numeric", "decimal", "tel"]);
/** Tambahkan atribut ini pada kolom (atau pembungkusnya) yang harus memakai keyboard bawaan. */
const NATIVE_ATTR = "data-native-keyboard";
const MODE_ATTR = "data-kb-mode";
/** Jeda setelah jari diangkat sebelum halaman kembali ke ukuran asli, agar tombol yang ditekan tidak bergeser. */
const RELEASE_MS = 150;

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
    setCaret(el, caretAfterReformat(value, caret, el.value));
  };
  place();
  queueMicrotask(place);
}

/**
 * Satu custom keyboard untuk seluruh aplikasi. Keyboard bawaan perangkat dimatikan,
 * sehingga ukuran layar tidak berubah. Halaman ditata sekali untuk setiap kolom yang diisi.
 */
export function KeyboardHost() {
  const [field, setField] = useState<Field | null>(null);
  const [, refresh] = useState(0);
  const fieldRef = useRef<Field | null>(null);
  const shownRef = useRef("");
  const openCount = useRef(0);
  /** Kolom yang disentuh langsung; kursornya ditempatkan browser di titik sentuh. */
  const touchedRef = useRef<Field | null>(null);
  const pointerDown = useRef(false);
  const releasePending = useRef(false);
  const arrangePending = useRef(false);
  /** True sampai sentuhan berikutnya: ketukan yang membuka keyboard tidak boleh sekaligus menutupnya. */
  const openedByGesture = useRef(false);
  const releaseTimer = useRef<number | undefined>(undefined);

  const releaseAfter = useCallback((ms: number) => {
    window.clearTimeout(releaseTimer.current);
    releaseTimer.current = window.setTimeout(() => {
      releasePending.current = false;
      if (!fieldRef.current) releaseKeyboardSpace();
    }, ms);
  }, []);

  const close = useCallback((blur: boolean) => {
    const el = fieldRef.current;
    if (!el) return;
    fieldRef.current = null;
    setField(null);
    // Selama jari masih menempel, ukuran halaman ditahan agar tombol yang ditekan tidak bergeser.
    releasePending.current = true;
    releaseAfter(pointerDown.current ? 2000 : RELEASE_MS);
    if (blur && document.activeElement === el) el.blur();
  }, [releaseAfter]);

  const open = useCallback((el: Field) => {
    if (fieldRef.current === el) return;
    window.clearTimeout(releaseTimer.current);
    releasePending.current = false;
    fieldRef.current = el;
    // Isi kolom baru dipakai seketika, tanpa sisa dari kolom sebelumnya.
    shownRef.current = el.value;
    // Kolom yang aktif tanpa disentuh langsung (lewat label atau otomatis) mulai dari akhir isinya.
    if (touchedRef.current !== el) setCaret(el, el.value.length);
    openCount.current += 1;
    openedByGesture.current = true;
    setField(el);
  }, []);

  // Penataan dijalankan tepat sebelum layar digambar, setelah ketukan selesai diproses:
  // kolom tidak bergeser di bawah jari, dan kursor langsung tergambar di posisi akhirnya.
  useLayoutEffect(() => {
    if (!field) return;
    const arrange = () => {
      // Selama tombol mouse masih ditekan, geseran ditunda agar teks tidak ikut terseleksi.
      if (pointerDown.current) arrangePending.current = true;
      else arrangeForKeyboard(field);
    };
    const frame = requestAnimationFrame(arrange);
    const onResize = () => arrangeForKeyboard(field);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      arrangePending.current = false;
      window.removeEventListener("resize", onResize);
    };
  }, [field]);

  useEffect(() => {
    const inKeyboard = (target: EventTarget | null) =>
      target instanceof Element && target.closest(`[${KEYBOARD_ATTR}]`) !== null;

    const onPointerDown = (e: PointerEvent) => {
      pointerDown.current = true;
      openedByGesture.current = false;
      if (inKeyboard(e.target)) return;
      const el = fieldFromPointer(e.target);
      touchedRef.current = el && e.target instanceof Node && el.contains(e.target) ? el : null;
      if (!el) return;
      // Dimatikan sebelum kolom aktif, supaya keyboard bawaan tidak sempat muncul.
      silenceNativeKeyboard(el);
      if (document.activeElement === el) open(el);
    };
    const onPointerEnd = () => {
      pointerDown.current = false;
      if (releasePending.current) releaseAfter(RELEASE_MS);
      if (arrangePending.current) {
        arrangePending.current = false;
        requestAnimationFrame(() => {
          if (fieldRef.current) arrangeForKeyboard(fieldRef.current);
        });
      }
    };
    // Keyboard ditutup oleh ketukan di luar kolom, bukan oleh sentuhan untuk menggulir formulir.
    const onClick = (e: MouseEvent) => {
      // Keyboard yang baru muncul di bawah jari membuat ketukan pembukanya terbaca sebagai ketukan di luar kolom.
      if (openedByGesture.current) return;
      if (!fieldRef.current || inKeyboard(e.target) || fieldFromPointer(e.target)) return;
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
      if (e.target !== fieldRef.current) return;
      if (inKeyboard(e.relatedTarget)) return;
      if (!toField(e.relatedTarget)) close(false);
    };
    const onInput = (e: Event) => {
      if (e.target === fieldRef.current) refresh((n) => n + 1);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerEnd, true);
    document.addEventListener("pointercancel", onPointerEnd, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    document.addEventListener("input", onInput, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerEnd, true);
      document.removeEventListener("pointercancel", onPointerEnd, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.removeEventListener("input", onInput, true);
      window.clearTimeout(releaseTimer.current);
      releaseKeyboardSpace();
    };
  }, [open, close, releaseAfter]);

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
