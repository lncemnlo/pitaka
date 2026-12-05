import { addMonths, monthOf, monthRange, type MonthRef } from '@/lib/dates';

export type ExportPreset = 'this-month' | 'last-month' | 'this-year' | 'all-time' | 'pick-month';

export const EXPORT_PRESETS: readonly { value: ExportPreset; label: string }[] = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'this-year', label: 'This year' },
  { value: 'all-time', label: 'All time' },
  { value: 'pick-month', label: 'Pick a month' },
];

/**
 * The [from, to) range, in local time and epoch ms, for an export preset.
 * `to` is exclusive: the start of the next month, year or day.
 */
export function exportRange(
  preset: ExportPreset,
  now: number,
  month?: MonthRef,
): { from: number; to: number } {
  const today = new Date(now);
  switch (preset) {
    case 'this-month':
      return monthRange(monthOf(now));
    case 'last-month':
      return monthRange(addMonths(monthOf(now), -1));
    case 'this-year': {
      const year = today.getFullYear();
      return { from: new Date(year, 0, 1).getTime(), to: new Date(year + 1, 0, 1).getTime() };
    }
    case 'all-time':
      // Built from the calendar fields so a DST change can't shift it off midnight.
      return {
        from: 0,
        to: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime(),
      };
    case 'pick-month':
      if (!month) {
        throw new Error('A month is needed to export a picked month');
      }
      return monthRange(month);
  }
}
