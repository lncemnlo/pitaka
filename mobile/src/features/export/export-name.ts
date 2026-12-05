import { dayKey } from '@/lib/dates';

const SHORT_MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

function dayWords(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * "pitaka-2026-12-01-to-2026-12-31.csv". `to` is exclusive, so the last day is the
 * millisecond before it (not `to` minus 24 hours, which DST changes would break).
 * For "All time", pass the date of the first transaction as `from`, not 0.
 */
export function exportFileName(from: number, to: number): string {
  return `pitaka-${dayKey(from)}-to-${dayKey(to - 1)}.csv`;
}

/** "1 Dec 2026 - 31 Dec 2026"; `allTime` gives "All time (1 Mar 2025 - 4 Dec 2026)". */
export function describeRange(from: number, to: number, allTime = false): string {
  const words = `${dayWords(from)} - ${dayWords(to - 1)}`;
  return allTime ? `All time (${words})` : words;
}
