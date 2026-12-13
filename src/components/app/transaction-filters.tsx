import { useState } from "react";
import { CustomSelect, TextInput } from "./ui";
import type { Category, Wallet } from "@/lib/data";

// Mengubah format YYYY-MM-DD menjadi DD-MM-YY (contoh: 2026-12-01 -> 01-12-26)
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
  const [openDate, setOpenDate] = useState(false);

  // Label rentang tanggal dengan format DD-MM-YY / DD-MM-YY
  const dateLabel =
    start && end
      ? `${fmtShortDate(start)} / ${fmtShortDate(end)}`
      : start
      ? `${fmtShortDate(start)} / ..`
      : end
      ? `.. / ${fmtShortDate(end)}`
      : "Semua Tanggal";

  // Opsi dompet tanpa bulatan warna agar tulisan efisien
  const walletOptions = [
    { value: "", label: "Semua Dompet" },
    ...wallets.map((w) => ({
      value: w.id,
      label: w.name,
    })),
  ];

  // Opsi tipe transaksi
  const typeOptions = [
    { value: "all", label: "Semua Tipe" },
    { value: "expense", label: "Pengeluaran" },
    { value: "income", label: "Pemasukan" },
    { value: "transfer", label: "Transfer" },
  ];

  // Saring kategori sesuai tipe yang dipilih
  const filteredCats = categories.filter((c) =>
    type === "all" || type === "transfer" ? true : c.kind === type
  );

  const categoryOptions = [
    { value: "", label: "Semua Kategori" },
    ...filteredCats.map((c) => ({
      value: c.id,
      label: c.name,
    })),
  ];

  return (
    <div className="space-y-2 w-full">
      {/* BARIS 1: Dompet (40%) & Rentang Tanggal (60%) */}
      <div className="grid grid-cols-[2fr_3fr] gap-2 w-full items-center">
        {/* Dropdown Dompet */}
        <CustomSelect
          value={walletId}
          onChange={setWalletId}
          options={walletOptions}
          placeholder="Semua Dompet"
        />

        {/* Dropdown Rentang Tanggal */}
        <div className="relative w-full">
          <button
            type="button"
            onClick={() => setOpenDate(!openDate)}
            className="w-full h-12 rounded-full bg-sand px-3 text-[12px] flex items-center justify-between outline-none transition-all focus:ring-2 focus:ring-terra/40 text-left"
          >
            <span
              className={`truncate tracking-tight ${
                start || end ? "text-ink font-semibold" : "text-muted"
              }`}
            >
              {dateLabel}
            </span>
            <svg
              className={`w-3.5 h-3.5 text-muted shrink-0 ml-1 transition-transform duration-200 ${
                openDate ? "rotate-180 text-terra" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {openDate && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setOpenDate(false)}
              />
              <div className="absolute right-0 top-full mt-2 z-50 w-72 max-w-[90vw] rounded-2xl border border-line bg-surface p-3.5 shadow-float space-y-2.5">
                {/* Tanggal Mulai */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted block">
                    Tanggal Mulai
                  </span>
                  <TextInput
                    type="date"
                    value={start}
                    max={end || undefined}
                    onChange={(e) => setStart(e.target.value)}
                    className="!h-9 !px-3 text-[12px] block appearance-none"
                  />
                </div>

                {/* Tanggal Selesai + Tombol Reset Kotak di Sampingnya */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted block">
                    Tanggal Selesai
                  </span>
                  <div className="flex items-center gap-1.5">
                    <TextInput
                      type="date"
                      value={end}
                      min={start || undefined}
                      onChange={(e) => setEnd(e.target.value)}
                      className="!h-9 !px-3 text-[12px] block appearance-none flex-1 min-w-0"
                    />

                    {/* Tombol Reset Kotak Minimalis */}
                    <button
                      type="button"
                      disabled={!start && !end}
                      onClick={() => {
                        setStart("");
                        setEnd("");
                      }}
                      title="Reset Tanggal"
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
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
            </>
          )}
        </div>
      </div>

      {/* BARIS 2: Tipe (40%) & Kategori (60%) */}
      <div className="grid grid-cols-[2fr_3fr] gap-2 w-full items-center">
        <CustomSelect
          value={type}
          onChange={(v) => {
            setType(v as "all" | "income" | "expense" | "transfer");
            setCategory(""); // Reset kategori bila tipe berganti
          }}
          options={typeOptions}
          placeholder="Semua Tipe"
        />

        <CustomSelect
          value={category}
          onChange={setCategory}
          options={categoryOptions}
          placeholder="Semua Kategori"
        />
      </div>
    </div>
  );
}
