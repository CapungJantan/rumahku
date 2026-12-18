import { useEffect } from "react";
import { Delete, Check } from "lucide-react";

interface IosKeypadProps {
  open: boolean;
  onClose: () => void;
  value: string;
  onChange: (val: string) => void;
  title?: string;
}

export function IosNumericKeypad({
  open,
  onClose,
  value,
  onChange,
  title = "Nominal",
}: IosKeypadProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  // Format ribuan otomatis saat angka ditekan
  const handleDigit = (char: string) => {
    const raw = value.replace(/\D/g, "");
    if (raw.length >= 12) return; // batas maksimal 12 digit (ratusan miliar)

    let next = raw;
    if (char === "000") {
      if (!raw || raw === "0") return;
      next = raw + "000";
    } else {
      next = raw === "0" ? char : raw + char;
    }

    // Format dengan titik pemisah ribuan
    const formatted = new Intl.NumberFormat("id-ID").format(Number(next));
    onChange(formatted);
  };

  const handleDelete = () => {
    const raw = value.replace(/\D/g, "");
    if (!raw) return;
    const next = raw.slice(0, -1);
    if (!next) {
      onChange("");
      return;
    }
    const formatted = new Intl.NumberFormat("id-ID").format(Number(next));
    onChange(formatted);
  };

  const handleClear = () => {
    onChange("");
  };

  return (
    <>
      {/* Backdrop transparan tipis untuk mendeteksi tap di luar keyboard */}
      <div 
        className="fixed inset-0 z-[85] bg-black/10 transition-opacity" 
        onClick={onClose} 
      />

      {/* Kontainer Keypad ala iOS */}
      <div className="fixed inset-x-0 bottom-0 z-[90] mx-auto w-full max-w-[440px] rounded-t-[20px] bg-[#D1D5DB]/95 p-2 pb-[calc(env(safe-area-inset-bottom)+8px)] backdrop-blur-md shadow-[0_-8px_25px_rgba(0,0,0,0.12)] select-none">
        {/* Bilah Aksesori Atas */}
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-black/5 text-[13px]">
          <button
            type="button"
            onClick={handleClear}
            className="text-muted hover:text-ink font-medium active:opacity-70"
          >
            Bersihkan
          </button>
          <span className="font-semibold text-ink text-[12px] opacity-70 tracking-wide">
            {title}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-semibold text-terra flex items-center gap-1 active:opacity-70"
          >
            <Check size={14} /> Selesai
          </button>
        </div>

        {/* Grid Angka 3x4 */}
        <div className="grid grid-cols-3 gap-1.5 pt-2 text-[22px] font-medium text-ink">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className="h-[48px] rounded-[10px] bg-white shadow-sm active:bg-[#ECEFF1] flex items-center justify-center font-sans"
            >
              {num}
            </button>
          ))}

          {/* Baris Bawah: 000, 0, Backspace */}
          <button
            type="button"
            onClick={() => handleDigit("000")}
            className="h-[48px] rounded-[10px] bg-[#E5E7EB] active:bg-white text-[15px] font-semibold text-muted flex items-center justify-center tracking-wider"
          >
            +000
          </button>

          <button
            type="button"
            onClick={() => handleDigit("0")}
            className="h-[48px] rounded-[10px] bg-white shadow-sm active:bg-[#ECEFF1] flex items-center justify-center font-sans"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="h-[48px] rounded-[10px] bg-[#E5E7EB] active:bg-white flex items-center justify-center text-muted"
          >
            <Delete size={20} />
          </button>
        </div>
      </div>
    </>
  );
}
