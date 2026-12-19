import React, { useState, useEffect, useCallback, useRef, memo } from "react";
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

const idrFormatter = new Intl.NumberFormat("id-ID");

// Cek dukungan getar sekali di awal agar tidak mengecek berulang-ulang setiap ketikan
const canVibrate =
  typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

const triggerHaptic = (duration = 10) => {
  if (!canVibrate) return;
  try {
    navigator.vibrate(duration);
  } catch {
    // Abaikan jika diblokir mode penghemat daya
  }
};

export const CustomKeyboard = memo(function CustomKeyboard({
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

  const latestRef = useRef({
    value,
    onChange,
    onClose,
    isShift,
    currentLayout,
    isCurrency,
  });
  latestRef.current = {
    value,
    onChange,
    onClose,
    isShift,
    currentLayout,
    isCurrency,
  };

  const openedAtRef = useRef<number>(0);

  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
      setCurrentLayout(initialMode === "numeric" ? "numeric" : "abc");
      setIsShift(false);
    }
  }, [initialMode, open]);

  const handleChar = useCallback((char: string) => {
    const { value, onChange, isShift, currentLayout, isCurrency } =
      latestRef.current;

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
  }, []);

  const handleDelete = useCallback(() => {
    const { value, onChange, currentLayout, isCurrency } = latestRef.current;

    if (isCurrency && currentLayout === "numeric") {
      const raw = value.replace(/\D/g, "");
      if (!raw) return;
      const next = raw.slice(0, -1);
      onChange(next ? idrFormatter.format(Number(next)) : "");
    } else {
      onChange(value.slice(0, -1));
    }
  }, []);

  const handleBackdropClose = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.target !== e.currentTarget) return;
    if (Date.now() - openedAtRef.current < 250) return;
    latestRef.current.onClose();
  }, []);

  const bindKeyPress = (action: () => void, hapticMs = 10) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      triggerHaptic(hapticMs);
      action();
    },
    onClick: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    },
  });

  if (!open || typeof document === "undefined") return null;

  const qwertyHitbox =
    "group flex-1 h-[48px] p-[2px] flex items-stretch justify-stretch touch-manipulation select-none focus:outline-none";
  const qwertyCap =
    "flex w-full h-full items-center justify-center rounded-[7px] bg-[#27272A] font-normal group-active:bg-[#3F3F46] group-active:scale-[0.96] transition-transform duration-75";
  const actionCap =
    "flex w-full h-full items-center justify-center rounded-[7px] bg-[#202023] text-white/80 group-active:bg-[#3F3F46] group-active:scale-[0.96] transition-transform duration-75";

  const numHitbox =
    "group h-[52px] p-[3px] flex items-stretch justify-stretch touch-manipulation select-none focus:outline-none";
  const numCap =
    "flex w-full h-full items-center justify-center rounded-[10px] bg-[#27272A] group-active:bg-[#3F3F46] group-active:scale-[0.97] transition-transform duration-75";

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[88] bg-black/50 touch-manipulation"
        onPointerDown={handleBackdropClose}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      />

      {/* Kontainer Keyboard */}
      <div
        {...{ [KEYBOARD_ATTR]: "" }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="fixed inset-x-0 bottom-0 z-[90] mx-auto w-full max-w-[440px] select-none rounded-t-[22px] bg-[#18181B] px-1 pt-1 shadow-[0_250px_0_250px_#18181B] border-t border-white/10"
        style={{
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 10px)",
        }}
      >
        {/* Bilah Aksesori Atas */}
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[12px]">
          <button
            type="button"
            {...bindKeyPress(() => latestRef.current.onChange(""), 15)}
            className="py-1 px-2 -ml-2 font-medium text-white/50 hover:text-white active:opacity-60 touch-manipulation"
          >
            Bersihkan
          </button>
          <span className="font-semibold text-white/80">
            {title || "Input"}
          </span>
          <button
            type="button"
            {...bindKeyPress(() => latestRef.current.onClose(), 15)}
            className="py-1 px-2 -mr-2 flex items-center gap-1 font-semibold text-terra active:opacity-60 touch-manipulation"
          >
            <Check size={14} /> Selesai
          </button>
        </div>

        {/* --- 1. TAMPILAN NUMERIC KEYPAD --- */}
        {currentLayout === "numeric" ? (
          <div className="grid grid-cols-3 pt-1 text-[22px] font-medium text-white">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                {...bindKeyPress(() => handleChar(num), 10)}
                className={numHitbox}
              >
                <span className={numCap}>{num}</span>
              </button>
            ))}
            <button
              type="button"
              {...bindKeyPress(() => handleChar("000"), 12)}
              className={numHitbox}
            >
              <span className="flex w-full h-full items-center justify-center rounded-[10px] bg-[#202023] text-[15px] font-semibold text-white/70 group-active:bg-[#3F3F46]">
                +000
              </span>
            </button>
            <button
              type="button"
              {...bindKeyPress(() => handleChar("0"), 10)}
              className={numHitbox}
            >
              <span className={numCap}>0</span>
            </button>
            <button
              type="button"
              {...bindKeyPress(handleDelete, 15)}
              className={numHitbox}
            >
              <span className="flex w-full h-full items-center justify-center rounded-[10px] bg-[#202023] text-white/80 group-active:bg-[#3F3F46]">
                <Delete size={20} />
              </span>
            </button>
          </div>
        ) : (
          /* --- 2. TAMPILAN QWERTY KEYBOARD --- */
          <div className="pt-1 text-[18px] text-white">
            {/* Baris 1 */}
            <div className="flex justify-center">
              {(currentLayout === "abc" ? ROW_1 : NUM_ROW_1).map((k) => (
                <button
                  key={k}
                  type="button"
                  {...bindKeyPress(() => handleChar(k), 10)}
                  className={qwertyHitbox}
                >
                  <span className={qwertyCap}>
                    {isShift ? k.toUpperCase() : k}
                  </span>
                </button>
              ))}
            </div>

            {/* Baris 2 */}
            <div className="flex justify-center px-2">
              {(currentLayout === "abc" ? ROW_2 : NUM_ROW_2).map((k) => (
                <button
                  key={k}
                  type="button"
                  {...bindKeyPress(() => handleChar(k), 10)}
                  className={qwertyHitbox}
                >
                  <span className={qwertyCap}>
                    {isShift ? k.toUpperCase() : k}
                  </span>
                </button>
              ))}
            </div>

            {/* Baris 3 */}
            <div className="flex justify-center">
              {currentLayout === "abc" ? (
                <button
                  type="button"
                  {...bindKeyPress(() => setIsShift((s) => !s), 12)}
                  className="group h-[48px] w-[44px] p-[2px] flex items-stretch justify-stretch touch-manipulation select-none"
                >
                  <span
                    className={`flex w-full h-full items-center justify-center rounded-[7px] ${
                      isShift
                        ? "bg-terra text-white"
                        : "bg-[#202023] text-white/80 group-active:bg-[#3F3F46]"
                    }`}
                  >
                    <ArrowUp size={18} />
                  </span>
                </button>
              ) : (
                <div className="w-[30px]" />
              )}

              {(currentLayout === "abc" ? ROW_3 : NUM_ROW_3).map((k) => (
                <button
                  key={k}
                  type="button"
                  {...bindKeyPress(() => handleChar(k), 10)}
                  className={qwertyHitbox}
                >
                  <span className={qwertyCap}>
                    {isShift ? k.toUpperCase() : k}
                  </span>
                </button>
              ))}

              <button
                type="button"
                {...bindKeyPress(handleDelete, 15)}
                className="group h-[48px] w-[44px] p-[2px] flex items-stretch justify-stretch touch-manipulation select-none"
              >
                <span className={actionCap}>
                  <Delete size={18} />
                </span>
              </button>
            </div>

            {/* Baris 4 */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                {...bindKeyPress(
                  () => setCurrentLayout((l) => (l === "abc" ? "123" : "abc")),
                  12
                )}
                className="group h-[48px] w-[58px] p-[2px] flex items-stretch justify-stretch text-[13px] font-semibold touch-manipulation select-none"
              >
                <span className={actionCap}>
                  {currentLayout === "abc" ? "123" : "ABC"}
                </span>
              </button>
              <button
                type="button"
                {...bindKeyPress(() => handleChar(" "), 10)}
                className="group h-[48px] flex-1 p-[2px] flex items-stretch justify-stretch text-[13px] text-white/50 touch-manipulation select-none"
              >
                <span className={qwertyCap}>spasi</span>
              </button>
              <button
                type="button"
                {...bindKeyPress(() => latestRef.current.onClose(), 15)}
                className="group h-[48px] w-[72px] p-[2px] flex items-stretch justify-stretch text-[13px] font-semibold text-white touch-manipulation select-none"
              >
                <span className="flex w-full h-full items-center justify-center rounded-[7px] bg-terra group-active:opacity-80">
                  Selesai
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body
  );
});
