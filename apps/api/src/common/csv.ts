/** A CSV file that opens correctly in Excel, also with Arabic text (UTF-8 with a byte order mark). */
export function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const cell = (v: string | number | boolean | null | undefined): string => {
    const s = v === null || v === undefined ? '' : String(v);
    // a text that starts like a formula is written as plain text, so a spreadsheet does not run it
    const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return '﻿' + [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Years of a report. By default two years before and two years after the current year. */
export function parseYearRange(from: unknown, to: unknown, now = new Date().getFullYear()): { from: number; to: number } | null {
  const f = from === undefined || from === null || from === '' ? now - 2 : Number(from);
  const t = to === undefined || to === null || to === '' ? now + 2 : Number(to);
  if (!Number.isInteger(f) || !Number.isInteger(t) || f < 2000 || t > 2100 || f > t || t - f > 30) return null;
  return { from: f, to: t };
}
