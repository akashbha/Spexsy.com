const DATE_IST_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a YYYY-MM-DD calendar date and returns its weekday (0=Sunday..6=Saturday)
 * using pure UTC calendar arithmetic so results are identical under any host timezone.
 */
export function getWeekdayFromDateIst(dateIst: string): number {
  if (!DATE_IST_REGEX.test(dateIst)) {
    throw new Error(`Invalid YYYY-MM-DD date: "${dateIst}"`);
  }
  const [y, m, d] = dateIst.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    throw new Error(`Non-existent calendar date: "${dateIst}"`);
  }
  return utc.getUTCDay();
}

export function getTodayIst(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(now);
}

export function shiftDateIst(dateIst: string, days: number): string {
  getWeekdayFromDateIst(dateIst);
  const [y, m, d] = dateIst.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
