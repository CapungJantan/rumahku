import { describe, expect, it } from "vitest";
import { nextFieldValue } from "./keyboard-edit";

describe("nextFieldValue", () => {
  it("menyisipkan huruf di posisi kursor, bukan di akhir", () => {
    expect(nextFieldValue({ current: "Belnja", shown: "Belnja", next: "Belnjaa", start: 3, end: 3 }))
      .toEqual({ value: "Belanja", caret: 4 });
  });
  it("menambahkan di akhir bila kolom tidak punya posisi kursor", () => {
    expect(nextFieldValue({ current: "a@b", shown: "a@b", next: "a@b.", start: null, end: null }))
      .toEqual({ value: "a@b.", caret: 4 });
  });
  it("menghapus satu huruf sebelum kursor", () => {
    expect(nextFieldValue({ current: "Gajii", shown: "Gajii", next: "Gaji", start: 5, end: 5 }))
      .toEqual({ value: "Gaji", caret: 4 });
  });
  it("tidak melewati batas panjang kolom (PIN 6 digit)", () => {
    expect(nextFieldValue({ current: "123456", shown: "123456", next: "1234567", start: 6, end: 6, maxLength: 6 }))
      .toBeNull();
  });
  it("Bersihkan mengosongkan kolom", () => {
    expect(nextFieldValue({ current: "Belanja", shown: "Belanja", next: "", start: 7, end: 7 }))
      .toEqual({ value: "", caret: 0 });
  });
});
