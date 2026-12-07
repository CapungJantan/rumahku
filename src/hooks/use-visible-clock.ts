import { useEffect, useState } from "react";

/** Keep the clock live only while its screen and the browser tab are visible. */
export function useVisibleClock(enabled: boolean) {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    function sync() {
      clearInterval(timer);
      if (!enabled || document.visibilityState === "hidden") return;
      setTime(new Date());
      timer = setInterval(() => setTime(new Date()), 60_000);
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [enabled]);
  return time;
}