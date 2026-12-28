import { expect, it, vi } from "vitest";
import { keepScrollAcrossRotation } from "./rotation-scroll";

it("mengembalikan posisi gulir setelah HP ditegakkan lagi", () => {
  const listeners = {} as { change: () => void; scroll: () => void };
  const media = {
    matches: false,
    addEventListener: (_: string, f: () => void) => (listeners.change = f),
    removeEventListener: vi.fn(),
  };
  const win = {
    scrollY: 0,
    matchMedia: () => media,
    addEventListener: (_: string, f: () => void) => (listeners.scroll = f),
    removeEventListener: vi.fn(),
    requestAnimationFrame: (f: () => void) => (f(), 1),
    cancelAnimationFrame: vi.fn(),
    scrollTo: vi.fn(),
  };
  keepScrollAcrossRotation(win as unknown as Window);
  win.scrollY = 600;
  listeners.scroll();
  media.matches = true;
  win.scrollY = 120; // bergeser karena disusun ulang saat miring
  listeners.scroll();
  listeners.change();
  expect(win.scrollTo).not.toHaveBeenCalled();
  media.matches = false;
  listeners.change();
  expect(win.scrollTo).toHaveBeenCalledWith({ left: 0, top: 600, behavior: "instant" });
});
