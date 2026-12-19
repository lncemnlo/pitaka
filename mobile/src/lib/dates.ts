/**
 * Date helpers. Timestamps are epoch milliseconds; "days" and "months" are in the
 * phone's local time zone, because that's how people think about their spending.
 */

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3));
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type MonthRef = { year: number; month: number }; // month: 0–11

export function monthOf(ts: number): MonthRef {
  const d = new Date(ts);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** [start, end) of a month in epoch ms. */
export function monthRange({ year, month }: MonthRef): { from: number; to: number } {
  return {
    from: new Date(year, month, 1).getTime(),
    to: new Date(year, month + 1, 1).getTime(),
  };
}

export function addMonths({ year, month }: MonthRef, delta: number): MonthRef {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function monthLabel({ year, month }: MonthRef): string {
  return `${MONTHS[month]} ${year}`;
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + days,
    d.getHours(),
    d.getMinutes(),
  ).getTime();
}

/** "2026-11-30" in local time; used to group by day. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** "Today", "Yesterday", or "Sat, 28 Nov" (with the year if it isn't this year). */
export function dayLabel(ts: number, now: number = Date.now()): string {
  const day = startOfDay(ts);
  const today = startOfDay(now);
  if (day === today) {
    return 'Today';
  }
  if (day === startOfDay(addDays(today, -1))) {
    return 'Yesterday';
  }
  const d = new Date(ts);
  const base = `${SHORT_DAYS[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
  return d.getFullYear() === new Date(now).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/**
 * The timestamp to store when the user picks a day: "now" if it's today,
 * otherwise noon on that day (so it can't slip into a neighbouring day).
 */
export function timestampForDay(dayStart: number, now: number = Date.now()): number {
  if (startOfDay(now) === dayStart) {
    return now;
  }
  const d = new Date(dayStart);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime();
}

/** "19 Dec 2026" */
export function dayWords(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
