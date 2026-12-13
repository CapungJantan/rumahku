import { useState } from "react";
import { CustomSelect } from "./ui";
import type { Category, Wallet } from "@/lib/data";

// Format YYYY-MM-DD -> DD-MM-YY
function fmtShortDate(d: string): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length !== 3) return d;
  const [y, m, day] = parts;
  return `${day}-${m}-${y?.slice(-2)}`;
}

export function TransactionFilters({
  walletId,
  setWalletId,
  wallets,
  type,
  setType,
  category,
  setCategory,
  categories,
  start,
  end,
  setStart,
  setEnd,
}: {
  walletId: string;
  setWalletId: (v: string) => void;
  wallets: Wallet[];
  type: string;
  setType: (v: "all" | "income" | "expense" | "transfer") => void;
  category: string;
  setCategory: (v: string) => void;
  categories: Category[];
  start: string;
  end: string;
  setStart: (v: string) => void;
  setEnd: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);

  // Menghitung jumlah filter aktif
  let activeCount = 0;
  if (walletId) activeCount++;
  if (type && type !== "all") activeCount++;
  if (category) activeCount++;
  if (start || end) activeCount++;

  const walletOptions = [
    { value: "", label: "Semua Dompet" },
    ...wallets.map((w) => ({ value: w.id, label: w.name })),
  ];

  const typeOptions = [
    { value: "all", label: "Semua Tipe" },
    { value: "expense", label: "Pengeluaran" },
    { value: "income", label: "Pemasukan" },
    { value: "transfer", label: "Transfer" },
  ];

  const filteredCats = categories.filter((c) =>
    type === "all" || type === "transfer" ? true : c.kind === type
  );

  const categoryOptions = [
    { value: "", label: "Semua Kategori" },
    ...filteredCats.map((c) => ({ value: c.id, label: c.name })),
  ];

  const handleResetAll = () => {
    setWalletId("");
    setType("all");
    setCategory("");
    setStart("");
    setEnd("");
  };

  return (
    <div className="relative inline-block">
      {/* Tombol Filter Utama */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`h-9 px-3 rounded-full border text-[12px] font-medium flex items-center gap-1.5 transition-colors shrink-0 ${
          activeCount > 0
            ? "bg-terra/10 border-terra/30 text-terra"
            : "bg-sand/70 border-line text-ink hover:bg-sand"
        }`}
      >
        <svg
          className="w-3.5 h-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        <span>Filter</span>
        {activeCount > 0 && (
          <span className="w-4 h-4 rounded-full bg-terra text-white text-[10px] font-bold flex items-center justify-center">
            {activeCount}
          </span>
        )}
      </button>

      {/* Popover Melayang di Bawah Tombol */}
      {open && (
        <>
          {/* Backdrop transparan penutup klik luar */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />

          {/* Kotak Melayang (diperlebar ke 320px agar muat berdampingan) */}
          <div className="absolute left-0 top-full mt-1.5 z-50 w-[320px] bg-surface rounded-2xl border border-line shadow-float p-3.5 space-y-3 animate-in fade-in zoom-in-95 duration-150">
            {/* Header: Judul di kiri, Reset & Tutup (✕) di kanan */}
            <div className="flex items-center justify-between border-b border-line/60 pb-2">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[13px] text-ink">Filter</span>
                {activeCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-terra/10 text-terra font-semibold">
                    {activeCount} aktif
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="text-[11px] font-medium text-terra hover:underline px-1 py-0.5"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-6 h-6 rounded-full bg-sand/80 flex items-center justify-center text-muted hover:text-ink text-xs transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Isi Pilihan Filter (Label Kiri, Input Kanan) */}
            <div className="space-y-2.5">
              {/* 1. Dompet */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium text-muted shrink-0">
                  Dompet
                </span>
                <div className="w-[185px]">
                  <CustomSelect
                    value={walletId}
                    onChange={setWalletId}
                    options={walletOptions}
                    placeholder="Semua Dompet"
                    buttonClassName="!h-8 text-[11px]"
                  />
                </div>
              </div>

              {/* 2. Rentang Tanggal */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col shrink-0">
                  <span className="text-[11px] font-medium text-muted">
                    Tanggal
                  </span>
                  {(start || end) && (
                    <span className="text-[9px] text-terra font-medium">
                      {fmtShortDate(start) || ".."} – {fmtShortDate(end) || ".."}
                    </span>
                  )}
                </div>

                <div className="w-[185px] h-8 rounded-full bg-sand px-2.5 flex items-center justify-between gap-1 text-[10px] text-ink focus-within:ring-2 focus-within:ring-terra/40 transition-all">
                  <input
                    type="date"
                    value={start}
                    max={end || undefined}
                    onChange={(e) => setStart(e.target.value)}
                    className="w-full bg-transparent outline-none text-[10px] text-center text-ink cursor-pointer"
                    aria-label="Tanggal mulai"
                  />
                  <span className="text-muted/60 text-[10px] shrink-0 font-bold select-none">
                    –
                  </span>
                  <input
                    type="date"
                    value={end}
                    min={start || undefined}
                    onChange={(e) => setEnd(e.target.value)}
                    className="w-full bg-transparent outline-none text-[10px] text-center text-ink cursor-pointer"
                    aria-label="Tanggal selesai"
                  />
                </div>
              </div>

              {/* 3. Tipe */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium text-muted shrink-0">
                  Tipe
                </span>
                <div className="w-[185px]">
                  <CustomSelect
                    value={type}
                    onChange={(v) => {
                      setType(v as "all" | "income" | "expense" | "transfer");
                      setCategory("");
                    }}
                    options={typeOptions}
                    placeholder="Semua Tipe"
                    buttonClassName="!h-8 text-[11px]"
                  />
                </div>
              </div>

              {/* 4. Kategori */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium text-muted shrink-0">
                  Kategori
                </span>
                <div className="w-[185px]">
                  <CustomSelect
                    value={category}
                    onChange={setCategory}
                    options={categoryOptions}
                    placeholder="Semua Kategori"
                    buttonClassName="!h-8 text-[11px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
