import type { Row } from "write-excel-file/browser";
import type { Category, Wallet } from "./data";
import { rp } from "./format";
import { budgetNote, monthName, type Report } from "./report";
import { exportRows } from "./transaction-export";

type Cell = string | number;
type Section = { sheet: string; head: string[]; rows: Cell[][] };

/** Isi laporan yang sama dipakai untuk Excel dan PDF. */
export function reportSections(report: Report, wallets: Wallet[], categories: Category[]): Section[] {
  const dated = Array.from(report.days.entries()).sort(([a], [b]) => a.localeCompare(b));
  return [
    {
      sheet: "Ringkasan",
      head: ["Bulan", "Pemasukan", "Pengeluaran", "Selisih"],
      rows: report.trend.map((p) => [monthName(p.key), p.income, p.expense, p.income - p.expense]),
    },
    { sheet: "Harian", head: ["Tanggal", "Pemasukan", "Pengeluaran"], rows: dated.map(([d, v]) => [d, v.income, v.expense]) },
    {
      sheet: "Kategori",
      head: ["Jenis", "Kategori", "Jumlah", "Persen", "Anggaran", "Keterangan"],
      rows: [
        ...report.incomeCategories.map((c): Cell[] => ["Pemasukan", c.name, c.amount, `${c.pct}%`, "", ""]),
        ...report.expenseCategories.map((c): Cell[] => ["Pengeluaran", c.name, c.amount, `${c.pct}%`, c.budget || "", budgetNote(c.amount, c.budget, rp)]),
      ],
    },
    {
      sheet: "Dompet",
      head: ["Dompet", "Masuk", "Keluar", "Transfer masuk", "Transfer keluar"],
      rows: report.wallets.map((w) => [w.name, w.income, w.expense, w.transferIn, w.transferOut]),
    },
    {
      sheet: "Transaksi",
      head: ["Tanggal", "Tipe", "Kategori", "Dompet", "Keterangan", "Jumlah"],
      rows: exportRows(report.rows, wallets, categories).map((r) => [r.date, r.type, r.category, r.wallet, r.note, r.amount]),
    },
  ];
}

export async function makeReportFile(format: "pdf" | "xlsx", report: Report, wallets: Wallet[], categories: Category[]) {
  const sections = reportSections(report, wallets, categories);
  if (format === "xlsx") {
    const { default: writeExcelFile } = await import("write-excel-file/browser");
    return writeExcelFile(
      sections.map((s) => ({
        sheet: s.sheet,
        columns: s.head.map(() => ({ width: 20 })),
        stickyRowsCount: 1,
        data: [
          s.head.map((value) => ({ value, fontWeight: "bold" })),
          ...s.rows.map((r) => r.map((v) => (typeof v === "number" ? { value: v, type: Number, format: "#,##0" } : { value: v, type: String }))),
        ] as Row[],
      })),
      { fontFamily: "Arial", fontSize: 11 },
    ).toBlob();
  }

  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // Huruf di luar Latin diganti "?" karena font bawaan PDF tidak memilikinya.
  const safe = (s: string) => Array.from(s).map((c) => { try { font.encodeText(c); return c; } catch { return "?"; } }).join("");
  const fit = (s: string, width: number) => {
    let text = safe(s.replace(/\s+/g, " "));
    if (font.widthOfTextAtSize(text, 8) <= width) return text;
    while (text && font.widthOfTextAtSize(`${text}...`, 8) > width) text = text.slice(0, -1);
    return `${text}...`;
  };
  let page = pdf.addPage([595, 842]);
  let y = 800;
  const room = (need: number) => {
    if (y - need < 40) {
      page = pdf.addPage([595, 842]);
      y = 800;
    }
  };
  page.drawText(safe(`Rumahku | Laporan ${monthName(report.month)}`), { x: 30, y, font: bold, size: 16 });
  y -= 20;
  page.drawText(safe(`Pemasukan ${rp(report.totalIncome)} | Pengeluaran ${rp(report.totalExpense)} | Selisih ${rp(report.totalIncome - report.totalExpense).replace("−", "-")}`), { x: 30, y, font, size: 10 });
  y -= 28;

  for (const s of sections) {
    const width = 535 / s.head.length;
    const line = (cells: Cell[], f: typeof font) => {
      cells.forEach((v, i) => {
        const text = typeof v === "number" ? rp(v).replace("−", "-") : v;
        page.drawText(fit(text, width - 6), { x: 30 + i * width, y, font: f, size: 8 });
      });
      y -= 13;
    };
    const header = () => {
      line(s.head, bold);
      page.drawLine({ start: { x: 30, y: y + 8 }, end: { x: 565, y: y + 8 }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
      y -= 3;
    };
    room(60);
    page.drawText(s.sheet, { x: 30, y, font: bold, size: 11 });
    y -= 16;
    header();
    for (const row of s.rows) {
      if (y < 40) {
        room(60);
        header();
      }
      line(row, font);
    }
    if (!s.rows.length) line(["Belum ada data"], font);
    y -= 16;
  }
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}
