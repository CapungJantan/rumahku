import { useEffect, useState } from "react";

const STOP_DELAY_MS = 220;

/**
 * scrolled: halaman tidak di posisi paling atas.
 * scrolling: pengguna sedang menggulir (kembali false sesaat setelah berhenti).
 */
export function useScrollState() {
  const [scrolled, setScrolled] = useState(false);
  const [scrolling, setScrolling] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setScrolled(window.scrollY > 4);
      setScrolling(true);
      clearTimeout(timer);
      timer = setTimeout(() => setScrolling(false), STOP_DELAY_MS);
    };
    setScrolled(window.scrollY > 4);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, []);

  return { scrolled, scrolling };
}
