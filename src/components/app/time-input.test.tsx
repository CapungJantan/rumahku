import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TimeInput } from "./time-input";

const asAgent = (ua: string) => vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TimeInput", () => {
  it("memakai input bawaan di iPhone", () => {
    asAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)");
    const { container } = render(<TimeInput label="Jam Mulai" value="07:00" onChange={() => {}} />);
    expect(container.querySelector('input[type="time"]')).not.toBeNull();
  });

  it("memakai roda di Android dan bergetar saat digeser", () => {
    asAgent("Mozilla/5.0 (Linux; Android 16)");
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const onChange = vi.fn();
    render(<TimeInput label="Jam Mulai" value="07:00" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Jam Mulai" }));
    const hours = screen.getByRole("listbox", { name: "Jam" });
    fireEvent.pointerDown(hours);
    hours.scrollTop = 9 * 40;
    fireEvent.scroll(hours);
    fireEvent.click(screen.getByRole("button", { name: "Pilih" }));

    expect(vibrate).toHaveBeenCalledWith(8);
    expect(onChange).toHaveBeenCalledWith("09:00");
  });
});
