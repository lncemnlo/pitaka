import {
  addDays,
  addMonths,
  dayKey,
  dayLabel,
  monthLabel,
  monthOf,
  monthRange,
  startOfDay,
  timestampForDay,
} from '../dates';

// All dates are built in local time so the tests pass in any time zone.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m, d, h, min).getTime();

describe('months', () => {
  it('gives the [start, end) range of a month', () => {
    expect(monthRange({ year: 2026, month: 10 })).toEqual({
      from: local(2026, 10, 1),
      to: local(2026, 11, 1),
    });
  });

  it('wraps across years', () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });

  it('labels and reads months', () => {
    expect(monthLabel({ year: 2026, month: 10 })).toBe('November 2026');
    expect(monthOf(local(2026, 10, 30, 23, 59))).toEqual({ year: 2026, month: 10 });
  });
});

describe('days', () => {
  const now = local(2026, 10, 30, 15, 0); // Mon 30 Nov 2026, 3 pm

  it('keys and labels days', () => {
    expect(dayKey(local(2026, 0, 5, 9))).toBe('2026-01-05');
    expect(dayLabel(local(2026, 10, 30, 0, 1), now)).toBe('Today');
    expect(dayLabel(local(2026, 10, 29, 23, 59), now)).toBe('Yesterday');
    expect(dayLabel(local(2026, 10, 28, 12), now)).toBe('Sat, 28 Nov');
    expect(dayLabel(local(2025, 11, 31, 12), now)).toBe('Wed, 31 Dec 2025');
  });

  it('moves by whole days', () => {
    expect(startOfDay(addDays(local(2026, 10, 30, 15), -1))).toBe(local(2026, 10, 29));
    expect(dayKey(addDays(local(2026, 11, 31, 12), 1))).toBe('2027-01-01');
  });

  it('stores "now" for today and noon for other days', () => {
    expect(timestampForDay(local(2026, 10, 30), now)).toBe(now);
    expect(timestampForDay(local(2026, 10, 28), now)).toBe(local(2026, 10, 28, 12));
  });
});
