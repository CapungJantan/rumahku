/**
 * Menerjemahkan tombol custom keyboard (yang hanya menambah/menghapus di akhir teks)
 * menjadi perubahan pada posisi kursor kolom yang sebenarnya.
 * Mengembalikan null bila tidak ada yang berubah.
 */
export function nextFieldValue(p: {
  /** Isi kolom saat ini. */
  current: string;
  /** Isi yang terakhir diberikan ke keyboard. */
  shown: string;
  /** Isi baru menurut keyboard. */
  next: string;
  start: number | null;
  end: number | null;
  /** Batas panjang kolom; nilai negatif berarti tanpa batas. */
  maxLength?: number;
}): { value: string; caret: number } | null {
  const { current, shown, next } = p;
  const start = Math.min(p.start ?? current.length, current.length);
  const end = Math.max(start, Math.min(p.end ?? start, current.length));

  if (next.length > shown.length && next.startsWith(shown)) {
    const inserted = next.slice(shown.length);
    const value = current.slice(0, start) + inserted + current.slice(end);
    if (p.maxLength !== undefined && p.maxLength >= 0 && value.length > p.maxLength) return null;
    return { value, caret: start + inserted.length };
  }
  // "Bersihkan" mengosongkan seluruh kolom.
  if (next === "" && shown.length > 1) return current ? { value: "", caret: 0 } : null;
  if (start !== end) return { value: current.slice(0, start) + current.slice(end), caret: start };
  if (start === 0) return null;
  return { value: current.slice(0, start - 1) + current.slice(start), caret: start - 1 };
}

/**
 * Posisi kursor setelah formulir menata ulang isi kolom (mis. menambah titik ribuan):
 * jaraknya dari akhir teks dipertahankan, sehingga kursor tetap di belakang ketikan terakhir.
 */
export function caretAfterReformat(written: string, caret: number, actual: string): number {
  if (actual === written) return caret;
  return Math.max(0, Math.min(actual.length, actual.length - (written.length - caret)));
}

/** Pada kolom angka, menghapus dari belakang pemisah berarti menghapus angka di depan pemisah itu. */
export function deleteStart(current: string, caret: number): number {
  let at = Math.min(caret, current.length);
  while (at > 1 && !/\d/.test(current[at - 1] ?? "")) at -= 1;
  return at;
}
