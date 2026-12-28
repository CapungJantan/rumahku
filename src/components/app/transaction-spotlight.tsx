import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Pencil, Trash2, X } from "lucide-react";
import { Btn } from "@/components/app/ui";

/** Portal avoids clipping by history groups and the scrollable bottom sheet. */
export function TransactionSpotlight({ children, className, label, onEdit, onDelete }: {
  children: ReactNode;
  className: string;
  label: string;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const trigger = useRef<HTMLSpanElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const close = () => setAnchor(null);

  useEffect(() => {
    if (!anchor) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setAnchor(null);
      }
      if (event.key === "Tab") {
        const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
        const first = buttons[0];
        const last = buttons.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const dismiss = () => setAnchor(null);
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      trigger.current?.querySelector("button")?.focus({ preventScroll: true });
    };
  }, [anchor]);

  const rowClass = `!h-auto !rounded-none !px-3.5 !font-normal w-full text-left ${className}`;
  return <>
    <span ref={trigger} className="block"><Btn type="button" variant="secondary" className={`${rowClass} !border-0`} aria-label={label}
      aria-haspopup="dialog" aria-expanded={Boolean(anchor)} onClick={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}>
      {children}
    </Btn></span>
    {anchor && createPortal(
      <div data-swipe-ignore="true" className="fixed inset-0 z-[100]" onWheel={(event) => event.preventDefault()} onTouchMove={(event) => event.preventDefault()}>
        <Btn variant="ghost" aria-label="Tutup pilihan transaksi" className="!absolute !inset-0 !h-full !w-full !rounded-none bg-ink/50" onClick={close} />
        <div ref={panel} role="dialog" aria-modal="true" aria-label="Pilihan transaksi" className="fixed bg-surface rounded-lg shadow-float"
          style={{ top: anchor.top, left: anchor.left, width: anchor.width }}>
          <div className={`${rowClass} flex items-center gap-2 !border-0`} style={{ minHeight: anchor.height }}>{children}</div>
          <div className={`absolute right-0 flex gap-1 bg-surface border border-line rounded-lg p-1 shadow-float ${anchor.bottom + 60 > window.innerHeight ? "bottom-full mb-2" : "top-full mt-2"}`}>
            {onEdit && <Btn variant="secondary" className="!h-11 !w-11 !p-0 !rounded-lg" title="Edit transaksi" aria-label="Edit transaksi" onClick={() => { close(); onEdit(); }}><Pencil size={18} /></Btn>}
            {onDelete && <Btn variant="secondary" className="!h-11 !w-11 !p-0 !rounded-lg text-destructive" title="Hapus transaksi" aria-label="Hapus transaksi" onClick={() => { close(); onDelete(); }}><Trash2 size={18} /></Btn>}
            <Btn variant="secondary" className="!h-11 !w-11 !p-0 !rounded-lg" title="Tutup" aria-label="Tutup pilihan" onClick={close}><X size={18} /></Btn>
          </div>
        </div>
      </div>, document.body
    )}
  </>;
}