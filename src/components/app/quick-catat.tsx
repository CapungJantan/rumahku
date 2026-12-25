import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { financeQuery } from "@/lib/finance.functions";
import { nextCatatMode, type CatatMode } from "@/lib/quick-catat";
import { cn } from "@/lib/utils";
import { CatatForm, TransferForm } from "./finance-sheets";
import { Btn } from "./ui";

const META: Record<CatatMode, { label: string; title: string; bg: string }> = {
  income: { label: "Pemasukan", title: "Catat Pemasukan", bg: "bg-catat-income" },
  expense: { label: "Pengeluaran", title: "Catat Pengeluaran", bg: "bg-catat-expense" },
  transfer: { label: "Transfer", title: "Transfer Antar Dompet", bg: "bg-catat-transfer" },
};

// Tombol melayang di kiri bawah, tepat di atas menu utama; menu terbuka persis di sebelah kanannya.
const BUTTON_BOTTOM = "bottom-[calc(var(--app-tab-height)_+_var(--app-tab-bottom)_+_10px)]";
const CARD_MAX_H = "max-h-[calc(100dvh_-_var(--app-tab-height)_-_var(--app-tab-bottom)_-_112px)]";

// Lembar belakang: digeser diagonal ke kiri-atas (tanpa miring) dengan tab indeks di sisi kiri,
// di atas tombol +. Tinggi tab dijaga agar tidak menimpa tombol saat lembar setinggi minimum.
const SHEET = "rounded-[20px] border border-ink/15 transition-colors duration-300";
const BACK_SHIFT = { second: "-translate-x-2 -translate-y-2", third: "-translate-x-4 -translate-y-4" } as const;
const TAB_TOP = { third: "top-5", second: "top-[116px]" } as const;

function BackSheet({ mode, place, onPick }: { mode: CatatMode; place: "second" | "third"; onPick: (m: CatatMode) => void }) {
  const m = META[mode];
  return (
    <div className={cn("absolute inset-0", SHEET, BACK_SHIFT[place], m.bg)}>
      <button
        type="button"
        onClick={() => onPick(mode)}
        aria-label={`Buka ${m.label}`}
        className={cn(
          "absolute right-full -mr-px w-6 h-[92px] grid place-items-center rounded-l-[10px] border border-r-0 border-ink/15 bg-inherit",
          "text-[10.5px] font-semibold tracking-[0.04em] text-ink/80 select-none active:text-ink",
          TAB_TOP[place],
        )}
      >
        <span className="[writing-mode:vertical-rl] rotate-180 whitespace-nowrap">{m.label}</span>
      </button>
    </div>
  );
}

export function QuickCatat() {
  const [mode, setMode] = useState<CatatMode | null>(null);
  const open = mode !== null;
  const frontRef = useRef<HTMLDivElement>(null);
  const finance = useQuery({ ...financeQuery(), enabled: open });

  const front = mode ?? "income";
  const second = nextCatatMode(front);
  const third = nextCatatMode(second);
  const close = () => setMode(null);

  // Kunci gulir halaman & tombol Escape selama menu terbuka
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMode(null); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Gerakan "membalik kertas" setiap kali giliran berganti
  useEffect(() => {
    const el = frontRef.current;
    if (!el || !mode) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { transform: "translate(-8px, -8px)", opacity: 0.6 },
        { transform: "translate(0, 0)", opacity: 1 },
      ],
      { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }, [mode]);

  const meta = META[front];
  const data = finance.data;

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Tutup menu catat"
          onClick={close}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none">
        <div className="relative mx-auto max-w-[440px]">
          {mode && (
            <div
              role="dialog"
              aria-label={meta.title}
              className={cn("pointer-events-auto absolute left-[100px] right-4", BUTTON_BOTTOM)}
            >
              {/* Tumpukan diagonal menghadap kiri: dua lembar belakang dan tab indeksnya di sisi tombol + */}
              <div className="relative">
                <BackSheet mode={third} place="third" onPick={setMode} />
                <BackSheet mode={second} place="second" onPick={setMode} />

                {/* Lembar depan: formulir aktif */}
                <div
                  ref={frontRef}
                  className={cn("relative min-h-[272px] shadow-float overflow-y-auto overscroll-contain", SHEET, CARD_MAX_H, meta.bg)}
                >
                  <div className="sticky top-0 z-10 bg-inherit rounded-t-[20px] flex items-center justify-between gap-2 pl-3.5 pr-1 pt-1.5 pb-0.5">
                    <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.01em] min-w-0 truncate">{meta.label}</h2>
                    <button type="button" onClick={close} aria-label="Tutup" className="w-10 h-10 shrink-0 grid place-items-center text-ink/60">
                      <X size={16} />
                    </button>
                  </div>

                  <div className="px-3.5 pt-0.5 pb-3.5">
                    {finance.isPending ? (
                      <p className="py-16 text-center text-[13px] text-ink/60">Memuat dompet…</p>
                    ) : finance.isError ? (
                      <div className="py-10 text-center space-y-3">
                        <p className="text-[13px] text-ink/70">Data dompet belum bisa dimuat.</p>
                        <Btn type="button" variant="secondary" onClick={() => void finance.refetch()}>Coba lagi</Btn>
                      </div>
                    ) : !data ? (
                      <p className="py-16 text-center text-[13px] text-ink/70">Buat atau gabung keluarga dulu di Beranda.</p>
                    ) : data.wallets.length === 0 ? (
                      <div className="py-10 text-center space-y-3">
                        <p className="text-[13px] text-ink/70">Belum ada dompet. Tambahkan dompet dulu di Keuangan.</p>
                        <Link to="/keuangan" onClick={close} className="inline-flex h-11 items-center px-5 rounded-full bg-terra text-surface text-[14px] font-semibold">Buka Keuangan</Link>
                      </div>
                    ) : mode === "transfer" ? (
                      <TransferForm onDone={close} me={data.me} wallets={data.wallets} walletBalances={data.walletBalances} />
                    ) : (
                      <CatatForm onDone={close} type={mode} me={data.me} wallets={data.wallets} categories={data.categories} walletBalances={data.walletBalances} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMode(nextCatatMode(mode))}
            aria-expanded={open}
            aria-label={open ? `Ganti ke ${META[second].label}` : "Catat transaksi"}
            className={cn("pointer-events-auto absolute left-5 w-14 h-14 grid place-items-center rounded-[16px] bg-ink text-surface shadow-float active:scale-95 transition-transform select-none", BUTTON_BOTTOM)}
          >
            <Plus size={26} strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </>
  );
}
