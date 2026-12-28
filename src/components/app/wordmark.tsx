import { cn } from "@/lib/utils";

/** Tulisan merek "ruma": huruf digambar khusus, huruf a berbentuk rumah. Warnanya mengikuti teks. */
export function Wordmark({ className, animated = false, merged = false }: { className?: string; animated?: boolean; merged?: boolean }) {
  return (
    <svg viewBox="40 328 280 72" role="img" aria-label="Ruma" className={cn("w-auto shrink-0 overflow-visible", animated && "ruma-animated", merged && "ruma-merged", className)}
      fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
      <g className="ruma-letters">
        <path className="ruma-r" d="M48 392V350M48 368Q52 350 74 350" />
        <path className="ruma-u" d="M96 350V374a18 18 0 0 0 36 0V350M132 374V392" />
        <path className="ruma-m" d="M160 392V350M160 368a18 18 0 0 1 36 0V392M196 368a18 18 0 0 1 36 0V392" />
      </g>
      <g className="ruma-home"><g className="ruma-house">
        <path d="M260 392V360L286 336L312 360V392Z" />
        <path className="ruma-door" d="M277 392V376a9 9 0 0 1 18 0V392Z" fill="currentColor" stroke="none" />
      </g></g>
    </svg>
  );
}

/** Tampilan memuat: logo di tengah dengan rumah yang bergerak. */
export function RumaLoading({ className, label = "Memuat" }: { className?: string; label?: string }) {
  return (
    <div className={cn("flex items-center justify-center select-none", className)} role="status" aria-busy="true" aria-label={label}>
      <Wordmark animated className="h-14 sm:h-20" />
    </div>
  );
}
