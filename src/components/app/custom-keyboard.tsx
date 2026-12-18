import React, { useState, useEffect } from "react";
import { Delete, Check, ArrowUp } from "lucide-react";

export type KeyboardMode = "numeric" | "text";

interface CustomKeyboardProps {
  open: boolean;
  mode: KeyboardMode;
  value: string;
  onChange: (newValue: string) => void;
  onClose: () => void;
  title?: string;
  isCurrency?: boolean;
}

export function CustomKeyboard({
  open,
  mode: initialMode,
  value,
  onChange,
  onClose,
  title,
  isCurrency = false,
}: CustomKeyboardProps) {
  const [currentLayout, setCurrentLayout] = useState<"abc" | "123" | "numeric">(
    initialMode === "numeric" ? "numeric" : "abc"
  );
  const [isShift, setIsShift] = useState(false);

  // Sinkronkan layout saat mode berubah atau saat keyboard dibuka
  useEffect(() => {
    setCurrentLayout(initialMode === "numeric" ? "numeric" : "abc");
    setIsShift(false);
  }, [initialMode, open]);

  if (!open) return null;

  // Penanganan ketukan karakter
  const handleChar = (char: string) => {
    if (isCurrency && currentLayout === "numeric") {
      const raw = value.replace(/\D/g, "");
      if (raw.length >= 12) return;
      let next = raw;
      if (char === "000") {
        if (!raw || raw === "0") return;
        next = raw + "000";
      } else {
        next = raw === "0" ? char : raw + char;
      }
      onChange(new Intl.NumberFormat("id-ID").format(Number(next)));
    } else {
      const toInsert = isShift ? char.toUpperCase() : char.toLowerCase();
      onChange(value + toInsert);
      if (isShift) setIsShift(false);
    }
  };

  // Penanganan hapus (backspace)
  const handleDelete = () => {
    if (isCurrency && currentLayout === "numeric") {
      const raw = value.replace(/\D/g, "");
      if (!raw) return;
      const next = raw.slice(0, -1);
      onChange(next ? new Intl.NumberFormat("id-ID").format(Number(next)) : "");
    } else {
      onChange(value.slice(0, -1));
    }
  };

  // Baris karakter QWERTY
  const row1 = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"];
  const row2 = ["a", "s", "d", "f", "g", "h", "j", "k", "l"];
  const row3 = ["z", "x", "c", "v", "b", "n", "m"];

  // Baris karakter Angka & Simbol Teks
  const numRow1 = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  const numRow2 = ["-", "/", ":", ";", "(", ")", "Rp", "&", "@", '"'];
  const numRow3 = [".", ",", "?", "!", "'", "%", "+"];

  return (
    <>
      {/* Backdrop transparan agar klik di luar menutup keyboard */}
      <div className="fixed inset-0 z-[88] bg-black/20" onClick={onClose} />

      {/* Panel Keyboard Hitam Penuh ke Bawah */}
      <div
        className="fixed inset-x-0 -bottom-[1px] z-[90] mx-auto w-full max-w-[440px] select-none rounded-t-[22px] bg-[#18181B] p-1.5 shadow-[0_-8px_25px_rgba(0,0,0,0.4)] border-t border-white/10"
        style={{
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 10px)",
        }}
      >
        {/* Ekstensi hitam ke bawah untuk menutup celah putih (overscroll/subpixel bleed) */}
        <div className="absolute -bottom-24 inset-x-0 h-24 bg-[#18181B] pointer-events-none" />

        {/* Bilah Aksesori Atas */}
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[12px]">
          <button
            type="button"
            onClick={() => onChange("")}
            className="font-medium text-white/50 hover:text-white active:opacity-60"
          >
            Bersihkan
          </button>
          <span className="font-semibold text-white/80">{title || "Input"}</span>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 font-semibold text-terra active:opacity-60"
          >
            <Check size={14} /> Selesai
          </button>
        </div>

        {/* --- 1. TAMPILAN KEYPAD NUMERIK (Hitam) --- */}
        {currentLayout === "numeric" ? (
          <div className="grid grid-cols-3 gap-1.5 pt-1.5 text-[22px] font-medium text-white">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleChar(num)}
                className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#27272A] shadow-sm active:bg-[#3F3F46]"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleChar("000")}
              className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#202023] text-[15px] font-semibold text-white/70 active:bg-[#3F3F46]"
            >
              +000
            </button>
            <button
              type="button"
              onClick={() => handleChar("0")}
              className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#27272A] shadow-sm active:bg-[#3F3F46]"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#202023] text-white/80 active:bg-[#3F3F46]"
            >
              <Delete size={20} />
            </button>
          </div>
        ) : (
          /* --- 2. TAMPILAN KEYBOARD QWERTY (Hitam) --- */
          <div className="space-y-1.5 pt-1.5 text-[18px] text-white">
            {/* Baris 1 */}
            <div className="flex justify-center gap-1">
              {(currentLayout === "abc" ? row1 : numRow1).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleChar(k)}
                  className="flex h-[42px] flex-1 items-center justify-center rounded-[7px] bg-[#27272A] font-normal shadow-sm active:bg-[#3F3F46]"
                >
                  {isShift ? k.toUpperCase() : k}
                </button>
              ))}
            </div>

            {/* Baris 2 */}
            <div className="flex justify-center gap-1 px-1.5">
              {(currentLayout === "abc" ? row2 : numRow2).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleChar(k)}
                  className="flex h-[42px] flex-1 items-center justify-center rounded-[7px] bg-[#27272A] font-normal shadow-sm active:bg-[#3F3F46]"
                >
                  {isShift ? k.toUpperCase() : k}
                </button>
              ))}
            </div>

            {/* Baris 3: Shift / Backspace */}
            <div className="flex justify-center gap-1">
              {currentLayout === "abc" ? (
                <button
                  type="button"
                  onClick={() => setIsShift((s) => !s)}
                  className={`flex h-[42px] w-[42px] items-center justify-center rounded-[7px] ${
                    isShift ? "bg-terra text-white" : "bg-[#202023] text-white/80"
                  } active:bg-[#3F3F46]`}
                >
                  <ArrowUp size={18} />
                </button>
              ) : (
                <div className="w-[30px]" />
              )}
              {(currentLayout === "abc" ? row3 : numRow3).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleChar(k)}
                  className="flex h-[42px] flex-1 items-center justify-center rounded-[7px] bg-[#27272A] font-normal shadow-sm active:bg-[#3F3F46]"
                >
                  {isShift ? k.toUpperCase() : k}
                </button>
              ))}
              <button
                type="button"
                onClick={handleDelete}
                className="flex h-[42px] w-[42px] items-center justify-center rounded-[7px] bg-[#202023] text-white/80 active:bg-[#3F3F46]"
              >
                <Delete size={18} />
              </button>
            </div>

            {/* Baris 4: 123/ABC + Spasi + Selesai */}
            <div className="flex items-center justify-center gap-1 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  setCurrentLayout((l) => (l === "abc" ? "123" : "abc"))
                }
                className="flex h-[42px] w-[56px] items-center justify-center rounded-[7px] bg-[#202023] text-[13px] font-semibold text-white/80 active:bg-[#3F3F46]"
              >
                {currentLayout === "abc" ? "123" : "ABC"}
              </button>
              <button
                type="button"
                onClick={() => handleChar(" ")}
                className="flex h-[42px] flex-1 items-center justify-center rounded-[7px] bg-[#27272A] text-[13px] text-white/50 shadow-sm active:bg-[#3F3F46]"
              >
                spasi
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-[42px] w-[70px] items-center justify-center rounded-[7px] bg-terra text-[13px] font-semibold text-white shadow-sm active:opacity-80"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
