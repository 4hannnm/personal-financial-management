const calendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Makassar",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value.slice(0, 4) !== "0000";
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !isValidMonth(value.slice(0, 7))) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function todayInMakassar(now: Date): string {
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year.padStart(4, "0")}-${parts.month}-${parts.day}`;
}

export function monthRange(month: string): { start: string; next: string } {
  if (!isValidMonth(month)) throw new Error("Pilih bulan yang valid.");
  const number = Number(month.slice(5));
  const start = `${month}-01`;
  const date = new Date(start);
  date.setUTCMonth(number);
  return { start, next: month === "9999-12" ? "9999-12-32" : date.toISOString().slice(0, 10) };
}

export function adjacentMonth(month: string, offset: -1 | 1): string | null {
  const date = new Date(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  const candidate = date.toISOString().slice(0, 7);
  return isValidMonth(candidate) ? candidate : null;
}
