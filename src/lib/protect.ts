/**
 * Penghalang zoom, blok, seret, salin, simpan, dan inspect.
 * Hanya mempersulit: keamanan data tetap ditentukan aturan akses (RLS) di server.
 */
const isField = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest("input, textarea, [contenteditable='true']");

export function isBlockedShortcut(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">, strict: boolean) {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && ["+", "-", "=", "0"].includes(e.key)) return true; // zoom
  if (!strict) return false;
  if (e.key === "F12") return true;
  const code = e.code;
  if (mod && (e.shiftKey || e.altKey) && ["KeyI", "KeyJ", "KeyC"].includes(code)) return true; // inspect
  return mod && ["KeyS", "KeyU", "KeyP"].includes(code); // simpan, lihat sumber, cetak
}

/** strict=false (mode pengembangan) membiarkan klik kanan dan alat pengembang. */
export function installProtection(strict: boolean) {
  const stop = (e: Event) => e.preventDefault();
  const outsideFields = (e: Event) => { if (!isField(e.target)) e.preventDefault(); };
  const onKey = (e: KeyboardEvent) => { if (isBlockedShortcut(e, strict)) e.preventDefault(); };
  const onWheel = (e: WheelEvent) => { if (e.ctrlKey) e.preventDefault(); };
  const onTouch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };

  const rules: [string, (e: never) => void][] = [
    ["gesturestart", stop], ["gesturechange", stop], ["dragstart", stop],
    ["touchstart", onTouch], ["wheel", onWheel], ["keydown", onKey],
    ["selectstart", outsideFields], ["copy", outsideFields], ["cut", outsideFields],
    ...(strict ? [["contextmenu", outsideFields] as [string, (e: never) => void]] : []),
  ];
  const options = { passive: false, capture: true };
  rules.forEach(([name, fn]) => document.addEventListener(name, fn as EventListener, options));
  return () => rules.forEach(([name, fn]) => document.removeEventListener(name, fn as EventListener, options));
}
