import { act, renderHook, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useVisibleClock } from "./use-visible-clock";

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

it("pauses the clock in a hidden tab and resumes on return", () => {
  vi.useFakeTimers();
  let visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility as DocumentVisibilityState);
  const { result, unmount } = renderHook(() => useVisibleClock(true));
  const start = result.current.getTime();
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(result.current.getTime()).toBe(start + 60_000);
  visibility = "hidden";
  act(() => { document.dispatchEvent(new Event("visibilitychange")); vi.advanceTimersByTime(120_000); });
  expect(result.current.getTime()).toBe(start + 60_000);
  visibility = "visible";
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(result.current.getTime()).toBe(start + 180_000);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("does not schedule a clock when viewing a different day", () => {
  vi.useFakeTimers();
  renderHook(() => useVisibleClock(false));
  expect(vi.getTimerCount()).toBe(0);
});