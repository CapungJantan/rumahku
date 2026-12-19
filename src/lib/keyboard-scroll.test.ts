import { describe, expect, it } from "vitest";
import { keyboardScrollDelta } from "./keyboard-scroll";

// Layar 764px, keyboard mulai di 484px, judul sheet berakhir di 140px.
const base = { keyboardTop: 484, visibleTop: 140 };

describe("keyboardScrollDelta", () => {
  it("tidak menggeser kolom yang sudah terlihat di atas keyboard", () => {
    expect(keyboardScrollDelta({ ...base, fieldTop: 200, fieldBottom: 248 })).toBe(0);
  });

  it("tidak menggeser kolom yang tepat berjarak 16px dari keyboard", () => {
    expect(keyboardScrollDelta({ ...base, fieldTop: 420, fieldBottom: 468 })).toBe(0);
  });

  it("menggeser kolom yang tertutup keyboard hanya sampai 16px di atasnya", () => {
    expect(keyboardScrollDelta({ ...base, fieldTop: 600, fieldBottom: 648 })).toBe(180);
  });

  it("menggeser kolom yang sebagian tertutup secukupnya saja", () => {
    expect(keyboardScrollDelta({ ...base, fieldTop: 450, fieldBottom: 498 })).toBe(30);
  });

  it("menurunkan kolom yang tertutup judul sheet", () => {
    expect(keyboardScrollDelta({ ...base, fieldTop: 100, fieldBottom: 148 })).toBe(-40);
  });
});
