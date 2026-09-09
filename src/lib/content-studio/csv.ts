// Minimal RFC-4180-ish CSV parser for the Content Studio import.
// Returns one object per data row, keyed by the header cells — the shape the
// backend import endpoint consumes (`ImportRow = Record<string, string>`).

/** Parse CSV text into rows of raw string cells, honouring quotes/escapes. */
function parseCells(text: string): string[][] {
  const s = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } // "" -> escaped quote
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field); field = "";
    } else if (c === "\n") {
      row.push(field); rows.push(row); row = []; field = "";
    } else {
      field += c;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

/** CSV text -> array of header-keyed row objects (empty lines skipped). */
export function csvToRows(text: string): Record<string, string>[] {
  const cells = parseCells(text);
  if (cells.length === 0) return [];

  const headers = cells[0].map((h) => h.trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < cells.length; i++) {
    const line = cells[i];
    if (line.length === 1 && line[0].trim() === "") continue; // blank line
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = (line[idx] ?? "").trim(); });
    rows.push(row);
  }
  return rows;
}
