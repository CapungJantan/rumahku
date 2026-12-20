import { describe, expect, it } from "vitest";
import { caretAfterReformat, deleteStart, nextFieldValue } from "./keyboard-edit";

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

describe("kursor pada kolom nominal", () => {
  it("tetap di belakang angka yang baru diketik setelah titik ribuan ditambahkan", () => {
    // "123" dengan kursor setelah 1, ketik 9 -> "1923" -> ditata menjadi "1.923"
    expect(caretAfterReformat("1923", 2, "1.923")).toBe(3);
  });
  it("tidak berubah bila isi kolom tidak ditata ulang", () => {
    expect(caretAfterReformat("Belanja", 4, "Belanja")).toBe(4);
  });
  it("menghapus dari belakang titik menghapus angka di depannya", () => {
    // "1.234" dengan kursor setelah titik: yang dihapus angka 1, bukan titiknya
    expect(deleteStart("1.234", 2)).toBe(1);
    expect(deleteStart("1.234", 5)).toBe(5);
  });
});
