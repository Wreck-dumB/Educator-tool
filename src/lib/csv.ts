/**
 * One CSV cell, safe to open in Excel or Google Sheets.
 *
 * Text that starts with = + - @ (or a tab/return) is run as a formula by
 * spreadsheets, so a child's name or a pick-up note like
 * `=HYPERLINK("http://evil","Click")` would become a live link or worse
 * ("CSV injection"). Those cells get a leading apostrophe, which spreadsheets
 * show as plain text. Numbers are left alone so totals still add up.
 */
export function csvCell(c: string | number | null | undefined): string {
  if (c == null) return "";
  let s = String(c);
  if (typeof c !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(",");
}

/** Longest date range an export will cover in one go. */
export const MAX_EXPORT_DAYS = 400;

export function exportRangeTooLong(from: string, to: string): boolean {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 > MAX_EXPORT_DAYS;
}
