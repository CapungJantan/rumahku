import type { Category, Tx, Wallet } from "./data";
import { rp } from "./format";
import type { Row } from "write-excel-file/browser";

export function exportRows(transactions: Tx[], wallets: Wallet[], categories: Category[]) {
  const walletNames = new Map(wallets.map((w) => [w.id, w.name]));
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  return transactions.map((t) => ({
    date: t.date, type: t.type === "income" ? "Pemasukan" : t.type === "expense" ? "Pengeluaran" : "Transfer",
    category: t.category_id ? categoryNames.get(t.category_id) ?? "Tanpa kategori" : "Tanpa kategori",
    wallet: walletNames.get(t.wallet_id) ?? "Dompet", note: t.note ?? "",
    amount: Number(t.amount),
    // Pengeluaran dicatat di Debet, pemasukan di Kredit; transfer tidak masuk keduanya.
    debit: t.type === "expense" ? Number(t.amount) : 0,
    credit: t.type === "income" ? Number(t.amount) : 0,
  }));
}
export async function makeTransactionFile(format: "pdf" | "xlsx", transactions: Tx[], wallets: Wallet[], categories: Category[], period: string) {
  const rows = exportRows(transactions, wallets, categories);
  if (format === "xlsx") {
    const { default: writeExcelFile } = await import("write-excel-file/browser");
    const header = ["Tanggal", "Tipe", "Kategori", "Dompet", "Keterangan", "Debet (Rp)", "Kredit (Rp)"];
    const fmt = '#,##0;(#,##0);"-"';
    const last = rows.length + 1;
    const data: Row[] = [header.map((value) => ({ value, fontWeight: "bold" })), ...rows.map((r) => [
      { value: r.date, type: String }, { value: r.type, type: String }, { value: r.category, type: String },
      { value: r.wallet, type: String }, { value: r.note, type: String, wrap: true },
      { value: r.debit, type: Number, format: fmt }, { value: r.credit, type: Number, format: fmt },
    ]), [
      { value: "TOTAL", fontWeight: "bold" }, null, null, null, null,
      { value: rows.length ? `SUM(F2:F${last})` : "0", type: "Formula", format: fmt, fontWeight: "bold" },
      { value: rows.length ? `SUM(G2:G${last})` : "0", type: "Formula", format: fmt, fontWeight: "bold" },
    ]];
    return writeExcelFile(data, { sheet: "Transaksi", columns: [14, 16, 24, 24, 44, 18, 18].map((width) => ({ width })), stickyRowsCount: 1 }, { fontFamily: "Arial", fontSize: 11 }).toBlob();
  }
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // PDF standard fonts support Latin; preserve unsupported characters as readable substitutes.
  const safe = (s: string) => Array.from(s).map((c) => { try { font.encodeText(c); return c; } catch { return "?"; } }).join("");
  const wrap = (text: string, width: number) => {
    const lines: string[] = []; let line = "";
    for (const char of safe(text).replace(/\s+/g, " ")) {
      if (font.widthOfTextAtSize(line + char, 8) > width) { lines.push(line); line = ""; }
      line += char;
    }
    lines.push(line); return lines;
  };
  const income = transactions.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  let page = pdf.addPage([842, 595]); let y = 0;
  const xs = [30, 96, 170, 290, 410, 640, 728]; const widths = [62, 70, 116, 116, 226, 84, 84];
  function addHeader() {
    page.drawText("Rumahku | Riwayat Transaksi", { x: 30, y: 558, font: bold, size: 17 });
    page.drawText(safe(period), { x: 30, y: 537, font, size: 10 });
    page.drawText(safe(`${rows.length} transaksi | Pemasukan ${rp(income)} | Pengeluaran ${rp(expense)}`), { x: 30, y: 519, font, size: 10 });
    ["Tanggal", "Tipe", "Kategori", "Dompet", "Keterangan", "Debet (Rp)", "Kredit (Rp)"].forEach((text, i) => {
      const x = xs[i]; if (x !== undefined) page.drawText(text, { x, y: 492, size: 9, font: bold });
    }); y = 473;
  }
  addHeader();
  for (const row of rows) {
    const cells = [row.date, row.type, row.category, row.wallet, row.note || "-", row.debit ? rp(row.debit) : "-", row.credit ? rp(row.credit) : "-"].map((text, i) => wrap(text, widths[i] ?? 80));
    // Split exceptionally long notes across pages without clipping text.
    const count = Math.max(...cells.map((c) => c.length));
    for (let line = 0; line < count; line++) {
      if (y < 38) { page = pdf.addPage([842, 595]); addHeader(); }
      cells.forEach((lines, i) => { const x = xs[i]; const text = lines[line]; if (x !== undefined && text) page.drawText(text, { x, y, font, size: 8 }); });
      y -= 11;
    }
    y -= 6; page.drawLine({ start: { x: 30, y }, end: { x: 812, y }, thickness: 0.3, color: rgb(0.8, 0.8, 0.8) }); y -= 10;
  }
  if (y < 50) { page = pdf.addPage([842, 595]); addHeader(); }
  page.drawLine({ start: { x: 30, y: y + 4 }, end: { x: 812, y: y + 4 }, thickness: 1 });
  page.drawText("TOTAL", { x: 30, y: y - 10, font: bold, size: 9 });
  page.drawText(safe(rp(expense)), { x: 640, y: y - 10, font: bold, size: 9 });
  page.drawText(safe(rp(income)), { x: 728, y: y - 10, font: bold, size: 9 });
  pdf.getPages().forEach((p, i) => p.drawText(`${i + 1} / ${pdf.getPageCount()}`, { x: 780, y: 20, font, size: 8 }));
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}
export async function deliverTransactionFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
