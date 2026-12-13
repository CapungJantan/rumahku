import { useState } from "react";
import { CustomSelect, TextInput, Btn } from "./ui";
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
  const [openSheet, setOpenSheet] = useState(false);

  // Menghitung jumlah filter yang sedang aktif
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
    <>
      {/* Tombol Filter Ringkas di Kiri Atas */}
      <button
        type="button"
        onClick={() => setOpenSheet(true)}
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

      {/* Bottom Sheet Filter Transaksi */}
      {openSheet && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-ink/40 transition-opacity"
            onClick={() => setOpenSheet(false)}
          />

          {/* Panel Sheet */}
          <div className="relative w-full max-w-[440px] bg-surface rounded-t-[28px] max-h-[85vh] overflow-y-auto p-5 pb-8 shadow-float space-y-4 animate-in slide-in-from-bottom-4 duration-200">
            {/* Header Sheet */}
            <div className="flex items-center justify-between border-b border-line/60 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[16px] text-ink">
                  Filter Transaksi
                </h3>
                {activeCount > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-terra/10 text-terra font-semibold">
                    {activeCount} Aktif
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpenSheet(false)}
                className="w-8 h-8 rounded-full bg-sand flex items-center justify-center text-muted hover:text-ink"
              >
                ✕
              </button>
            </div>

            {/* Isi Kontrol Filter */}
            <div className="space-y-3.5 pt-1">
              {/* 1. Filter Dompet */}
              <div className="space-y-1">
                <span className="text-[12px] font-semibold text-muted">
                  Dompet
                </span>
                <CustomSelect
                  value={walletId}
                  onChange={setWalletId}
                  options={walletOptions}
                  placeholder="Semua Dompet"
                />
              </div>

              {/* 2. Filter Rentang Tanggal */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-muted">
                    Rentang Tanggal
                  </span>
                  {(start || end) && (
                    <span className="text-[11px] text-terra font-medium">
                      {fmtShortDate(start) || ".."} / {fmtShortDate(end) || ".."}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted">Mulai</span>
                    <TextInput
                      type="date"
                      value={start}
                      max={end || undefined}
                      onChange={(e) => setStart(e.target.value)}
                      className="!h-10 !px-3 text-[12px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted">Selesai</span>
                    <div className="flex items-center gap-1.5">
                      <TextInput
                        type="date"
                        value={end}
                        min={start || undefined}
                        onChange={(e) => setEnd(e.target.value)}
                        className="!h-10 !px-3 text-[12px] flex-1 min-w-0"
                      />
                      <button
                        type="button"
                        disabled={!start && !end}
                        onClick={() => {
                          setStart("");
                          setEnd("");
                        }}
                        title="Reset Tanggal"
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                          start || end
                            ? "bg-terra/10 hover:bg-terra/20 text-terra border-terra/25 cursor-pointer"
                            : "bg-sand/50 text-muted/40 border-line/50 cursor-not-allowed"
                        }`}
                      >
                        <svg
                          className="w-4 h-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                          <path d="M3 3v5h5" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Filter Tipe */}
              <div className="space-y-1">
                <span className="text-[12px] font-semibold text-muted">
                  Tipe Transaksi
                </span>
                <CustomSelect
                  value={type}
                  onChange={(v) => {
                    setType(v as "all" | "income" | "expense" | "transfer");
                    setCategory("");
                  }}
                  options={typeOptions}
                  placeholder="Semua Tipe"
                />
              </div>

              {/* 4. Filter Kategori */}
              <div className="space-y-1">
                <span className="text-[12px] font-semibold text-muted">
                  Kategori
                </span>
                <CustomSelect
                  value={category}
                  onChange={setCategory}
                  options={categoryOptions}
                  placeholder="Semua Kategori"
                />
              </div>
            </div>

            {/* Tombol Aksi Bawah */}
            <div className="flex items-center gap-2 pt-3 border-t border-line/60">
              <Btn
                type="button"
                variant="secondary"
                disabled={activeCount === 0}
                onClick={handleResetAll}
                className="flex-1 !h-11 text-[13px]"
              >
                Reset Semua
              </Btn>
              <Btn
                type="button"
                variant="primary"
                onClick={() => setOpenSheet(false)}
                className="flex-1 !h-11 text-[13px]"
              >
                Selesai
              </Btn>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
