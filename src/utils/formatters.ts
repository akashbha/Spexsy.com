/**
 * Shared formatting and scheduling date utilities for SPEXSY.
 */

export interface UpcomingDateOption {
  iso: string;
  weekday: string;
  dayNum: string;
  month: string;
  label: string;
}

/**
 * Generates future booking dates starting from tomorrow to prevent
 * past or same-day clinic booking errors.
 */
export function getUpcomingDates(count = 10): UpcomingDateOption[] {
  const list: UpcomingDateOption[] = [];
  const today = new Date();
  for (let i = 1; i <= count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
    const dayNum = String(d.getDate());
    const month = d.toLocaleDateString('en-IN', { month: 'short' });
    list.push({
      iso,
      weekday,
      dayNum,
      month,
      label: `${weekday}, ${dayNum} ${month}`,
    });
  }
  return list;
}

/**
 * Formats a numeric amount in Indian Rupees (INR) using en-IN grouping.
 */
export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
