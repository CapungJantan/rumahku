import { cn } from "@/lib/utils";

/** Tulisan merek "ruma": huruf digambar khusus, huruf a berbentuk rumah. Warnanya mengikuti teks. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="40 328 280 72" role="img" aria-label="Ruma" className={cn("w-auto shrink-0", className)}
      fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
      <path d="M48 392V350M48 368Q52 350 74 350M96 350V374a18 18 0 0 0 36 0V350M132 374V392M160 392V350M160 368a18 18 0 0 1 36 0V392M196 368a18 18 0 0 1 36 0V392M260 392V360L286 336L312 360V392Z" />
      <path d="M277 392V376a9 9 0 0 1 18 0V392Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
