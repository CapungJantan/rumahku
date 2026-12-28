import { expect, it } from "vitest";
import { isBlockedShortcut } from "./protect";

const key = (k: string, code: string, extra = {}) => ({ key: k, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...extra });

it("blocks save, inspect and zoom shortcuts", () => {
  expect(isBlockedShortcut(key("s", "KeyS", { ctrlKey: true }), true)).toBe(true);
  expect(isBlockedShortcut(key("I", "KeyI", { ctrlKey: true, shiftKey: true }), true)).toBe(true);
  expect(isBlockedShortcut(key("F12", "F12"), true)).toBe(true);
  expect(isBlockedShortcut(key("+", "Equal", { metaKey: true }), false)).toBe(true);
});

it("leaves typing and ordinary copy/paste keys alone", () => {
  expect(isBlockedShortcut(key("s", "KeyS"), true)).toBe(false);
  expect(isBlockedShortcut(key("v", "KeyV", { ctrlKey: true }), true)).toBe(false);
  expect(isBlockedShortcut(key("c", "KeyC", { ctrlKey: true }), true)).toBe(false);
});
