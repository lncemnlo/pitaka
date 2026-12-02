import { billStatus, dueDateFor, daysUntilDue, reminderDateFor } from '../due-dates';

// All dates are built in local time so the tests pass in any time zone.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m, d, h, min).getTime();

const NOV = { year: 2026, month: 10 };

describe('dueDateFor', () => {
  it('uses the due day when the month has it', () => {
    expect(dueDateFor(15, NOV)).toBe(local(2026, 10, 15));
    expect(dueDateFor(1, NOV)).toBe(local(2026, 10, 1));
  });

  it('clamps day 31 to the end of February (non-leap and leap)', () => {
    expect(dueDateFor(31, { year: 2026, month: 1 })).toBe(local(2026, 1, 28));
    expect(dueDateFor(31, { year: 2028, month: 1 })).toBe(local(2028, 1, 29));
  });

  it('clamps day 31 to 30 in 30-day months', () => {
    expect(dueDateFor(31, { year: 2026, month: 3 })).toBe(local(2026, 3, 30));
    expect(dueDateFor(31, NOV)).toBe(local(2026, 10, 30));
  });

  it('keeps day 31 in 31-day months', () => {
    expect(dueDateFor(31, { year: 2026, month: 0 })).toBe(local(2026, 0, 31));
  });

  it('rejects an invalid due day', () => {
    for (const bad of [0, 32, -1, 1.5, NaN]) {
      expect(() => dueDateFor(bad, NOV)).toThrow(/dueDay/);
    }
  });
});

describe('reminderDateFor', () => {
  it('subtracts the notice days', () => {
    expect(reminderDateFor(15, 3, NOV)).toBe(local(2026, 10, 12));
    expect(reminderDateFor(15, 0, NOV)).toBe(local(2026, 10, 15));
  });

  it('crosses into the previous month', () => {
    expect(reminderDateFor(2, 5, NOV)).toBe(local(2026, 9, 28));
  });

  it('crosses into the previous year', () => {
    expect(reminderDateFor(1, 2, { year: 2026, month: 0 })).toBe(local(2025, 11, 30));
  });

  it('rejects invalid notice days and due days', () => {
    for (const bad of [-1, 8, 1.5, NaN]) {
      expect(() => reminderDateFor(15, bad, NOV)).toThrow(/noticeDays/);
    }
    expect(() => reminderDateFor(0, 3, NOV)).toThrow(/dueDay/);
  });
});

describe('billStatus', () => {
  const base = { dueDay: 15, noticeDays: 3, month: NOV, paid: false };

  it('is upcoming before the reminder date', () => {
    expect(billStatus({ ...base, now: local(2026, 10, 11, 23, 59) })).toBe('upcoming');
  });

  it('is due_soon from the reminder date until the due date', () => {
    expect(billStatus({ ...base, now: local(2026, 10, 12, 0, 0) })).toBe('due_soon');
    expect(billStatus({ ...base, now: local(2026, 10, 14, 23, 59) })).toBe('due_soon');
  });

  it('is due_today on the due date, at any time of day', () => {
    expect(billStatus({ ...base, now: local(2026, 10, 15, 0, 0) })).toBe('due_today');
    expect(billStatus({ ...base, now: local(2026, 10, 15, 23, 59) })).toBe('due_today');
  });

  it('is overdue after the due date', () => {
    expect(billStatus({ ...base, now: local(2026, 10, 16, 0, 0) })).toBe('overdue');
  });

  it('is due_today (never due_soon) with no notice days', () => {
    expect(billStatus({ ...base, noticeDays: 0, now: local(2026, 10, 14) })).toBe('upcoming');
    expect(billStatus({ ...base, noticeDays: 0, now: local(2026, 10, 15) })).toBe('due_today');
  });

  it('is due_soon when the reminder falls in the previous month', () => {
    const args = { dueDay: 2, noticeDays: 5, month: NOV, paid: false };
    expect(billStatus({ ...args, now: local(2026, 9, 27) })).toBe('upcoming');
    expect(billStatus({ ...args, now: local(2026, 9, 28) })).toBe('due_soon');
  });

  it('paid wins over every other status', () => {
    expect(billStatus({ ...base, paid: true, now: local(2026, 10, 1) })).toBe('paid');
    expect(billStatus({ ...base, paid: true, now: local(2026, 10, 14) })).toBe('paid');
    expect(billStatus({ ...base, paid: true, now: local(2026, 10, 15) })).toBe('paid');
    expect(billStatus({ ...base, paid: true, now: local(2026, 10, 28) })).toBe('paid');
  });

  it('rejects invalid inputs', () => {
    const now = local(2026, 10, 1);
    expect(() => billStatus({ ...base, dueDay: 0, now })).toThrow(/dueDay/);
    expect(() => billStatus({ ...base, noticeDays: 8, now })).toThrow(/noticeDays/);
    expect(() => billStatus({ ...base, paid: true, noticeDays: -1, now })).toThrow(/noticeDays/);
  });
});

describe('daysUntilDue', () => {
  it('is positive before the due date', () => {
    expect(daysUntilDue(15, NOV, local(2026, 10, 10, 18, 30))).toBe(5);
  });

  it('is zero on the due date, at any time of day', () => {
    expect(daysUntilDue(15, NOV, local(2026, 10, 15, 0, 0))).toBe(0);
    expect(daysUntilDue(15, NOV, local(2026, 10, 15, 23, 59))).toBe(0);
  });

  it('is negative after the due date', () => {
    expect(daysUntilDue(15, NOV, local(2026, 10, 18, 9, 0))).toBe(-3);
  });

  it('counts across month boundaries and clamped due days', () => {
    expect(daysUntilDue(31, { year: 2026, month: 1 }, local(2026, 0, 31))).toBe(28);
  });

  it('rejects an invalid due day', () => {
    expect(() => daysUntilDue(32, NOV, local(2026, 10, 1))).toThrow(/dueDay/);
  });
});
