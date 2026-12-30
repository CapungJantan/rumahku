import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { financeQuery } from "@/lib/finance.functions";
import { CATAT_ORDER, nextCatatMode, type CatatMode } from "@/lib/quick-catat";
import { cn } from "@/lib/utils";
import { CatatForm, TransferForm } from "./finance-sheets";
import { Btn } from "./ui";

const META: Record<CatatMode, { label: string; title: string; bg: string; color: string }> = {
  income: { label: "Pemasukan", title: "Catat Pemasukan", bg: "bg-catat-income", color: "var(--catat-income)" },
  expense: { label: "Pengeluaran", title: "Catat Pengeluaran", bg: "bg-catat-expense", color: "var(--catat-expense)" },
  transfer: { label: "Transfer", title: "Transfer Antar Dompet", bg: "bg-catat-transfer", color: "var(--catat-transfer)" },
};

// Tombol + tetap di kiri bawah; formulir terbuka di tengah, tepat di atasnya.
const BUTTON_BOTTOM = "bottom-[calc(var(--app-tab-height)_+_var(--app-tab-bottom)_+_10px)]";
const PANEL_BOTTOM = "bottom-[calc(var(--app-tab-height)_+_var(--app-tab-bottom)_+_74px)]";
const CARD_MAX_H = "max-h-[calc(100dvh_-_var(--app-tab-height)_-_var(--app-tab-bottom)_-_134px)]";

// Tab map folder: lembar aktif lebih tinggi dan menyatu dengan formulir di bawahnya.
function FolderTabs({ active, onPick }: { active: CatatMode; onPick: (m: CatatMode) => void }) {
  return (
    <div className="flex items-end gap-1">
      {CATAT_ORDER.map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onPick(m)}
          aria-pressed={m === active}
          className={cn(
            "flex-1 min-w-0 truncate rounded-t-[14px] px-1 text-[13px] text-surface select-none transition-[height]",
            m === active ? "h-11 font-semibold" : "h-9 font-medium",
            META[m].bg,
          )}
        >
          {META[m].label}
        </button>
      ))}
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

  useEffect(() => {
    const el = frontRef.current;
    if (!el || !mode) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { opacity: 0.6 },
        { opacity: 1 },
      ],
      { duration: 200, easing: "ease-out" },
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
          className="fixed inset-0 z-40 bg-black/60 animate-in fade-in duration-150"
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none">
        <div className="relative mx-auto max-w-[440px] sm:max-w-[640px]">
          {mode && (
            <div
              role="dialog"
              aria-label={meta.title}
              className={cn("pointer-events-auto absolute left-4 right-4", PANEL_BOTTOM)}
            >
              <div className="relative">
                <FolderTabs active={front} onPick={setMode} />

                {/* Formulir aktif. Kapsul isian dibuat putih agar kontras di atas warna lembar */}
                {/* Lembar krem; warna jenis transaksi dipakai di bingkai, nominal, dan tombol Simpan */}
                <div
                  ref={frontRef}
                  style={{ borderColor: meta.color, "--catat": meta.color } as CSSProperties}
                  className={cn("relative min-h-[272px] shadow-float overflow-y-auto overscroll-contain rounded-b-[20px] border-[3px] border-t-[6px] bg-bg [&_.bg-sand]:!bg-surface [&_input.font-num]:!text-[var(--catat)] [&_button[type=submit]]:!bg-[var(--catat)] [&_button[type=submit]]:!text-surface", CARD_MAX_H)}
                >
                  <div className="sticky top-0 z-10 bg-inherit flex items-center justify-between gap-2 pl-3.5 pr-1 pt-1">
                    <h2 className="text-[13px] font-medium text-ink/70 min-w-0 truncate">{meta.title}</h2>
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
