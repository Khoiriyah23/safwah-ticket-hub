// A cell is plain text, a number, empty, or { raw } for text that must reach
// the spreadsheet exactly as written (see phoneCell).
export type CsvCell = string | number | null | undefined | { raw: string };

// Spreadsheet apps run cells that start with = + - @ as formulas. Buyer names
// and addresses are typed by users, so neutralise those.
function neutralise(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function escapeCell(cell: CsvCell): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "object") return `"${cell.raw.replace(/"/g, '""')}"`;
  const text = typeof cell === "number" ? String(cell) : neutralise(cell);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Keeps a phone number as text so Excel doesn't drop the leading 0
export function phoneCell(value: string | null | undefined): CsvCell {
  const v = (value ?? "").trim();
  return /^[+\d][\d\s-]*$/.test(v) ? { raw: `="${v}"` } : v;
}

export function fileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "event"
  );
}

export function downloadCsv(filename: string, rows: CsvCell[][]): void {
  const body = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");
  // Byte-order mark so Excel reads UTF-8 correctly (₦, Arabic names, accents)
  const blob = new Blob(["\uFEFF" + body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
