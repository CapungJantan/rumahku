import { useState } from "react";
import { CustomSelect, TextInput } from "./ui";
import type { Category, Wallet } from "@/lib/data";

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

// Format layar lebar: 01 Jan 26
function fmtDateWide(d: string): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length !== 3) return d;
  const [y, m, day] = parts;
  const monthIdx = parseInt(m, 10) - 1;
  const monthName = MONTHS_SHORT[monthIdx] || m;
  return `${day} ${monthName} ${y?.slice(-2)}`;
}

// Format layar kecil: 01-1-26 (menggunakan angka bulan 1, 2, 3 tanpa leading zero)
function fmtDateNarrow(d: string): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length !== 3) return d;
  const [y, m, day] = parts;
  const monthNum = parseInt(m, 10);
  return `${day}-${monthNum}-${y?.slice(-2)}`;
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

  // Label layar lebar (Jan, Feb, Mar)
  const labelWide =
    start && end
      ? `${fmtDateWide(start)} / ${fmtDateWide(end)}`
      : start
      ? `${fmtDateWide(start)} / ..`
      : end
      ? `.. / ${fmtDateWide(end)}`
      : "Semua Tanggal";

  // Label layar kecil (1, 2, 3)
  const labelNarrow =
    start && end
      ? `${fmtDateNarrow(start)} / ${fmtDateNarrow(end)}`
      : start
      ? `${fmtDateNarrow(start)} / ..`
      : end
      ? `.. / ${fmtDateNarrow(end)}`
      : "Semua Tgl";

  const walletOptions = [
    { value: "", label: "Semua Dompet" },
    ...wallets.map((w) => ({
      value: w.id,
      label: w.name,
    })),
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
    ...filteredCats.map((c) => ({
      value: c.id,
      label: c.name,
    })),
  ];

  // Standarisasi style tombol dropdown agar ukuran dan font sama persis
  const dropdownBtnStyle = "!h-11 !px-3.5 !text-[13px]";

  return (
    <div className="space-y-2 w-full">
      {/* BARIS 1: Dompet (Lebar Penuh Fleksibel) & Kotak Tanggal (Ringkas Pas Tulisan) */}
      <div className="flex items-center gap-2 w-full">
        {/* Dropdown Dompet */}
        <div className="flex-1 min-w-0">
          <CustomSelect
            value={walletId}
            onChange={setWalletId}
            options={walletOptions}
            placeholder="Semua Dompet"
            buttonClassName={dropdownBtnStyle}
          />
        </div>

        {/* Dropdown Tanggal Ringkas */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpenDate(!openDate)}
            className={`h-11 rounded-full bg-sand px-3 text-[13px] flex items-center gap-1.5 outline-none transition-all focus:ring-2 focus:ring-terra/40 text-left whitespace-nowrap ${
              start || end ? "text-ink font-semibold" : "text-muted"
            }`}
          >
            {/* Format Layar Cukup Lebar: Jan, Feb, Mar */}
            <span className="hidden min-[410px]:inline tracking-tight">
              {labelWide}
            </span>

            {/* Format Layar Lebih Kecil: 1, 2, 3 */}
            <span className="inline min-[410px]:hidden tracking-tight">
              {labelNarrow}
            </span>

            <svg
              className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-200 ${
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

                {/* Tanggal Selesai + Tombol Reset Kotak */}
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

      {/* BARIS 2: Tipe & Kategori (Ukuran & Font Selaras dengan Baris 1) */}
      <div className="grid grid-cols-2 gap-2 w-full">
        <CustomSelect
          value={type}
          onChange={(v) => {
            setType(v as "all" | "income" | "expense" | "transfer");
            setCategory("");
          }}
          options={typeOptions}
          placeholder="Semua Tipe"
          buttonClassName={dropdownBtnStyle}
        />

        <CustomSelect
          value={category}
          onChange={setCategory}
          options={categoryOptions}
          placeholder="Semua Kategori"
          buttonClassName={dropdownBtnStyle}
        />
      </div>
    </div>
  );
}
