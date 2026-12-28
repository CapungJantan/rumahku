// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Balance, BalanceToggle, hideBalances } from "./balance-visibility";

afterEach(() => { act(hideBalances); cleanup(); });

const show = () => {
  render(<><Balance value={1000} /><BalanceToggle /></>);
  fireEvent.click(screen.getByLabelText("Tampilkan saldo"));
  expect(screen.queryByLabelText("Saldo disembunyikan")).toBeNull();
};

it("hides again when the app asks (page change or lock)", () => {
  show();
  act(hideBalances);
  expect(screen.getByLabelText("Saldo disembunyikan")).toBeTruthy();
});

it("hides again when the app is left or closed", () => {
  show();
  act(() => { window.dispatchEvent(new Event("pagehide")); });
  expect(screen.getByLabelText("Saldo disembunyikan")).toBeTruthy();
});
