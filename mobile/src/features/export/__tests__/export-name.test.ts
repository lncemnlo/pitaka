import { describeRange, exportFileName } from '../export-name';
import { exportRange } from '../export-range';

const at = (y: number, m: number, d: number) => new Date(y, m, d).getTime();

describe('exportFileName', () => {
  it('names a month by its first and last day', () => {
    expect(exportFileName(at(2026, 11, 1), at(2027, 0, 1))).toBe(
      'pitaka-2026-12-01-to-2026-12-31.csv',
    );
  });

  it('names a year', () => {
    const { from, to } = exportRange('this-year', at(2026, 5, 10));
    expect(exportFileName(from, to)).toBe('pitaka-2026-01-01-to-2026-12-31.csv');
  });

  it('ends a leap-year February on the 29th', () => {
    const { from, to } = exportRange('pick-month', at(2026, 5, 10), { year: 2028, month: 1 });
    expect(exportFileName(from, to)).toBe('pitaka-2028-02-01-to-2028-02-29.csv');
  });

  it('ends an all-time export today', () => {
    expect(exportFileName(at(2025, 2, 3), at(2026, 11, 5))).toBe(
      'pitaka-2025-03-03-to-2026-12-04.csv',
    );
  });
});

describe('describeRange', () => {
  it('writes the first and last day in words', () => {
    expect(describeRange(at(2026, 11, 1), at(2027, 0, 1))).toBe('1 Dec 2026 - 31 Dec 2026');
  });

  it('labels an all-time range', () => {
    expect(describeRange(at(2025, 2, 3), at(2026, 11, 5), true)).toBe(
      'All time (3 Mar 2025 - 4 Dec 2026)',
    );
  });
});
