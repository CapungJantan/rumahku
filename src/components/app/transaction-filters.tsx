import { useState } from "react";
import { CustomSelect, TextInput } from "./ui";
import type { Category, Wallet } from "@/lib/data";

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

  // Label tampilan untuk tombol rentang tanggal
  const dateLabel =
    start && end
      ? `${start.slice(5)} s/d ${end.slice(5)}`
      : start
      ? `Dari ${start.slice(5)}`
      : end
      ? `Sampai ${end.slice(5)}`
      : "Rentang Tanggal";

  // Opsi dompet lengkap dengan warna kartu
  const walletOptions = [
    { value: "", label: "Semua Dompet" },
    ...wallets.map((w) => ({
      value: w.id,
      label: w.name,
      color: w.color,
    })),
  ];

  // Opsi tipe transaksi
  const typeOptions = [
    { value: "all", label: "Semua Tipe" },
    { value: "expense", label: "Pengeluaran" },
    { value: "income", label: "Pemasukan" },
    { value: "transfer", label: "Transfer" },
  ];

  // Kategori disaring otomatis bila tipe pemasukan/pengeluaran dipilih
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
      {/* BARIS 1: Dompet & Rentang Tanggal (Rata Tepi Kanan-Kiri) */}
      <div className="grid grid-cols-2 gap-2 w-full">
        {/* Dropdown Dompet */}
        <CustomSelect
          value={walletId}
          onChange={setWalletId}
          options={walletOptions}
          placeholder="Semua Dompet"
        />

        {/* Dropdown Rentang Tanggal (Tampilan sama persis dengan CustomSelect) */}
        <div className="relative w-full">
          <button
            type="button"
            onClick={() => setOpenDate(!openDate)}
            className="w-full h-12 rounded-full bg-sand px-4 text-[13px] flex items-center justify-between outline-none transition-all focus:ring-2 focus:ring-terra/40 text-left"
          >
            <span className={`truncate ${start || end ? "text-ink font-medium" : "text-muted"}`}>
              {dateLabel}
            </span>
            <svg
              className={`w-4 h-4 text-muted shrink-0 transition-transform duration-200 ${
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
              <div className="fixed inset-0 z-40" onClick={() => setOpenDate(false)} />
              <div className="absolute right-0 top-full mt-2 z-50 w-64 max-w-[90vw] rounded-2xl border border-line bg-surface p-3 shadow-float space-y-2.5">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Tanggal Mulai</span>
                  <TextInput
                    type="date"
                    value={start}
                    max={end || undefined}
                    onChange={(e) => setStart(e.target.value)}
                    className="!h-9 !px-3 text-[12px] block appearance-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Tanggal Selesai</span>
                  <TextInput
                    type="date"
                    value={end}
                    min={start || undefined}
                    onChange={(e) => setEnd(e.target.value)}
                    className="!h-9 !px-3 text-[12px] block appearance-none"
                  />
                </div>
                {(start || end) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStart("");
                      setEnd("");
                    }}
                    className="w-full text-center text-[12px] text-terra font-semibold hover:underline pt-1"
                  >
                    Reset Tanggal
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* BARIS 2: Tipe & Kategori (Rata Tepi Kanan-Kiri) */}
      <div className="grid grid-cols-2 gap-2 w-full">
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
