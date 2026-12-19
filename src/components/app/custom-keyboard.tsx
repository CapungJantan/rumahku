import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Delete, Check, ArrowUp } from "lucide-react";
import { KEYBOARD_ATTR } from "@/lib/keyboard-scroll";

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

const ROW_1 = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"];
const ROW_2 = ["a", "s", "d", "f", "g", "h", "j", "k", "l"];
const ROW_3 = ["z", "x", "c", "v", "b", "n", "m"];

const NUM_ROW_1 = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const NUM_ROW_2 = ["-", "/", ":", ";", "(", ")", "Rp", "&", "@", '"'];
const NUM_ROW_3 = [".", ",", "?", "!", "'", "%", "+"];

// Simpan formatter di luar agar tidak dibuat ulang setiap ketikan
const idrFormatter = new Intl.NumberFormat("id-ID");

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

  useEffect(() => {
    setCurrentLayout(initialMode === "numeric" ? "numeric" : "abc");
    setIsShift(false);
  }, [initialMode, open]);

  const handleChar = useCallback(
    (char: string) => {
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
        onChange(idrFormatter.format(Number(next)));
      } else {
        const toInsert = isShift ? char.toUpperCase() : char.toLowerCase();
        onChange(value + toInsert);
        if (isShift) setIsShift(false);
      }
    },
    [isCurrency, currentLayout, value, onChange, isShift]
  );

  const handleDelete = useCallback(() => {
    if (isCurrency && currentLayout === "numeric") {
      const raw = value.replace(/\D/g, "");
      if (!raw) return;
      const next = raw.slice(0, -1);
      onChange(next ? idrFormatter.format(Number(next)) : "");
    } else {
      onChange(value.slice(0, -1));
    }
  }, [isCurrency, currentLayout, value, onChange]);

  // Helper agar sentuhan langsung merespons tanpa menunggu onClick 300ms
  const bindKeyPress = (action: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault(); // Mencegah fokus input hilang / scroll tidak sengaja
      action();
    },
  });

  if (!open || typeof document === "undefined") return null;

  const keyBaseClass =
    "flex items-center justify-center rounded-[7px] bg-[#27272A] font-normal active:bg-[#3F3F46] touch-manipulation cursor-pointer";
  const actionKeyClass =
    "flex items-center justify-center rounded-[7px] bg-[#202023] text-white/80 active:bg-[#3F3F46] touch-manipulation cursor-pointer";

  return createPortal(
    <>
      {/* Backdrop ringan tanpa backdrop-blur agar GPU tidak berat */}
      <div
        className="fixed inset-0 z-[88] bg-black/50"
        onPointerDown={(e) => {
          e.preventDefault();
          onClose();
        }}
      />

      {/* Kontainer Keyboard */}
      <div
        {...{ [KEYBOARD_ATTR]: "" }}
        className="fixed inset-x-0 bottom-0 z-[90] mx-auto w-full max-w-[440px] select-none rounded-t-[22px] bg-[#18181B] p-1.5 shadow-[0_250px_0_250px_#18181B] border-t border-white/10 will-change-transform"
        style={{
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 12px)",
        }}
      >
        {/* Bilah Aksesori Atas */}
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[12px]">
          <button
            type="button"
            {...bindKeyPress(() => onChange(""))}
            className="font-medium text-white/50 hover:text-white active:opacity-60 touch-manipulation"
          >
            Bersihkan
          </button>
          <span className="font-semibold text-white/80">
            {title || "Input"}
          </span>
          <button
            type="button"
            {...bindKeyPress(onClose)}
            className="flex items-center gap-1 font-semibold text-terra active:opacity-60 touch-manipulation"
          >
            <Check size={14} /> Selesai
          </button>
        </div>

        {/* --- 1. TAMPILAN NUMERIC KEYPAD --- */}
        {currentLayout === "numeric" ? (
          <div className="grid grid-cols-3 gap-1.5 pt-1.5 text-[22px] font-medium text-white">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                {...bindKeyPress(() => handleChar(num))}
                className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#27272A] active:bg-[#3F3F46] touch-manipulation"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              {...bindKeyPress(() => handleChar("000"))}
              className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#202023] text-[15px] font-semibold text-white/70 active:bg-[#3F3F46] touch-manipulation"
            >
              +000
            </button>
            <button
              type="button"
              {...bindKeyPress(() => handleChar("0"))}
              className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#27272A] active:bg-[#3F3F46] touch-manipulation"
            >
              0
            </button>
            <button
              type="button"
              {...bindKeyPress(handleDelete)}
              className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#202023] text-white/80 active:bg-[#3F3F46] touch-manipulation"
            >
              <Delete size={20} />
            </button>
          </div>
        ) : (
          /* --- 2. TAMPILAN QWERTY KEYBOARD --- */
          <div className="space-y-1.5 pt-1.5 text-[18px] text-white">
            {/* Baris 1 */}
            <div className="flex justify-center gap-1">
              {(currentLayout === "abc" ? ROW_1 : NUM_ROW_1).map((k) => (
                <button
                  key={k}
                  type="button"
                  {...bindKeyPress(() => handleChar(k))}
                  className={`h-[42px] flex-1 ${keyBaseClass}`}
                >
                  {isShift ? k.toUpperCase() : k}
                </button>
              ))}
            </div>

            {/* Baris 2 */}
            <div className="flex justify-center gap-1 px-1.5">
              {(currentLayout === "abc" ? ROW_2 : NUM_ROW_2).map((k) => (
                <button
                  key={k}
                  type="button"
                  {...bindKeyPress(() => handleChar(k))}
                  className={`h-[42px] flex-1 ${keyBaseClass}`}
                >
                  {isShift ? k.toUpperCase() : k}
                </button>
              ))}
            </div>

            {/* Baris 3 */}
            <div className="flex justify-center gap-1">
              {currentLayout === "abc" ? (
                <button
                  type="button"
                  {...bindKeyPress(() => setIsShift((s) => !s))}
                  className={`h-[42px] w-[42px] ${
                    isShift
                      ? "flex items-center justify-center rounded-[7px] bg-terra text-white touch-manipulation"
                      : actionKeyClass
                  }`}
                >
                  <ArrowUp size={18} />
                </button>
              ) : (
                <div className="w-[30px]" />
              )}

              {(currentLayout === "abc" ? ROW_3 : NUM_ROW_3).map((k) => (
                <button
                  key={k}
                  type="button"
                  {...bindKeyPress(() => handleChar(k))}
                  className={`h-[42px] flex-1 ${keyBaseClass}`}
                >
                  {isShift ? k.toUpperCase() : k}
                </button>
              ))}

              <button
                type="button"
                {...bindKeyPress(handleDelete)}
                className={`h-[42px] w-[42px] ${actionKeyClass}`}
              >
                <Delete size={18} />
              </button>
            </div>

            {/* Baris 4 */}
            <div className="flex items-center justify-center gap-1 pt-0.5">
              <button
                type="button"
                {...bindKeyPress(() =>
                  setCurrentLayout((l) => (l === "abc" ? "123" : "abc"))
                )}
                className={`h-[42px] w-[56px] text-[13px] font-semibold ${actionKeyClass}`}
              >
                {currentLayout === "abc" ? "123" : "ABC"}
              </button>
              <button
                type="button"
                {...bindKeyPress(() => handleChar(" "))}
                className={`h-[42px] flex-1 text-[13px] text-white/50 ${keyBaseClass}`}
              >
                spasi
              </button>
              <button
                type="button"
                {...bindKeyPress(onClose)}
                className="flex h-[42px] w-[70px] items-center justify-center rounded-[7px] bg-terra text-[13px] font-semibold text-white active:opacity-80 touch-manipulation"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body
  );
}
