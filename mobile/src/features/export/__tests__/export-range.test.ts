import { exportRange } from '../export-range';

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m, d, h, min).getTime();

// Friday 4 December 2026, mid-afternoon.
const NOW = at(2026, 11, 4, 15, 30);

describe('exportRange', () => {
  it('this month runs to the start of the next month, rolling December into January', () => {
    expect(exportRange('this-month', NOW)).toEqual({ from: at(2026, 11, 1), to: at(2027, 0, 1) });
  });

  it('last month', () => {
    expect(exportRange('last-month', NOW)).toEqual({ from: at(2026, 10, 1), to: at(2026, 11, 1) });
  });

  it('last month in January is December of the year before', () => {
    expect(exportRange('last-month', at(2027, 0, 15))).toEqual({
      from: at(2026, 11, 1),
      to: at(2027, 0, 1),
    });
  });

  it('this year', () => {
    expect(exportRange('this-year', NOW)).toEqual({ from: at(2026, 0, 1), to: at(2027, 0, 1) });
  });

  it('all time runs from 0 to the start of tomorrow, whatever the time of day', () => {
    expect(exportRange('all-time', NOW)).toEqual({ from: 0, to: at(2026, 11, 5) });
    expect(exportRange('all-time', at(2026, 11, 31, 23, 59))).toEqual({
      from: 0,
      to: at(2027, 0, 1),
    });
  });

  it('a picked month uses that month, not now', () => {
    expect(exportRange('pick-month', NOW, { year: 2026, month: 5 })).toEqual({
      from: at(2026, 5, 1),
      to: at(2026, 6, 1),
    });
  });

  it('a picked leap-year February has 29 days', () => {
    const { from, to } = exportRange('pick-month', NOW, { year: 2028, month: 1 });
    expect(from).toBe(at(2028, 1, 1));
    expect(to).toBe(at(2028, 2, 1));
    expect(new Date(to - 1).getDate()).toBe(29);
  });

  it('a picked February in a non-leap year has 28 days', () => {
    const { to } = exportRange('pick-month', NOW, { year: 2027, month: 1 });
    expect(new Date(to - 1).getDate()).toBe(28);
  });

  it('throws when pick-month has no month', () => {
    expect(() => exportRange('pick-month', NOW)).toThrow();
  });
});
