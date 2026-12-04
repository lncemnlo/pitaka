import type { Bill } from '@/db/schema';
import { formatPeso } from '@/lib/money';

import { planBillReminders } from '../reminder-plan';

// All dates are built in local time so the tests pass in any time zone.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m, d, h, min).getTime();

// Fixed "now": Dec 1 2026, 8:00 local (month index 11).
const NOW = local(2026, 11, 1, 8);

function makeBill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: 'b1',
    name: 'Meralco',
    amountCentavos: 245000,
    walletId: 'w1',
    categoryId: 'c1',
    dueDay: 15,
    remindDaysBefore: 3,
    lastPaidMonth: null,
    active: true,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...overrides,
  };
}

describe('planBillReminders', () => {
  it('emits an advance and a due-day reminder at 9:00', () => {
    const [advance, due] = planBillReminders([makeBill()], NOW, { months: 1 }, { w1: 'GCash' });
    expect(advance).toEqual({
      id: 'bill:b1:2026-12:advance',
      billId: 'b1',
      fireAt: local(2026, 11, 12, 9),
      title: 'Meralco is due in 3 days',
      body: `${formatPeso(245000)} from GCash on Dec 15`,
      kind: 'advance',
    });
    expect(due).toEqual({
      id: 'bill:b1:2026-12:due_day',
      billId: 'b1',
      fireAt: local(2026, 11, 15, 9),
      title: 'Meralco is due today',
      body: `${formatPeso(245000)} from GCash on Dec 15`,
      kind: 'due_day',
    });
  });

  it('gives one due_day reminder when remindDaysBefore is 0', () => {
    const r = planBillReminders([makeBill({ remindDaysBefore: 0 })], NOW, { months: 1 });
    expect(r).toHaveLength(1);
    expect(r[0].kind).toBe('due_day');
  });

  it('skips a paid month but keeps the other', () => {
    const r = planBillReminders([makeBill({ lastPaidMonth: '2026-12' })], NOW);
    expect(r.map((x) => x.id)).toEqual(['bill:b1:2027-01:advance', 'bill:b1:2027-01:due_day']);
  });

  it('keeps the December advance reminder when only November is paid', () => {
    const r = planBillReminders([makeBill({ lastPaidMonth: '2026-11' })], NOW, { months: 1 });
    expect(r).toHaveLength(2);
  });

  it('skips reminders at or before now, including the exact boundary', () => {
    const advanceAt = local(2026, 11, 12, 9);
    const atBoundary = planBillReminders([makeBill()], advanceAt, { months: 1 });
    expect(atBoundary.map((x) => x.kind)).toEqual(['due_day']);
    const before = planBillReminders([makeBill()], advanceAt - 1, { months: 1 });
    expect(before.map((x) => x.kind)).toEqual(['advance', 'due_day']);
    const afterAll = planBillReminders([makeBill()], local(2026, 11, 15, 9), { months: 1 });
    expect(afterAll).toEqual([]);
  });

  it('clamps due day 31 to Feb 28 in a non-leap year', () => {
    const now = local(2027, 1, 1, 8);
    const r = planBillReminders([makeBill({ dueDay: 31, remindDaysBefore: 2 })], now, {
      months: 1,
    });
    expect(r.map((x) => x.fireAt)).toEqual([local(2027, 1, 26, 9), local(2027, 1, 28, 9)]);
    expect(r[1].body).toContain('on Feb 28');
  });

  it('keeps a reminder that falls in the previous month, with the bill month in the id', () => {
    const now = local(2026, 10, 20, 8);
    const r = planBillReminders([makeBill({ dueDay: 2, remindDaysBefore: 5 })], now, {
      months: 2,
    });
    const advance = r.find((x) => x.id === 'bill:b1:2026-12:advance');
    expect(advance?.fireAt).toBe(local(2026, 10, 27, 9));
    expect(advance?.body).toContain('on Dec 2');
  });

  it('ignores inactive and deleted bills', () => {
    const r = planBillReminders(
      [makeBill({ id: 'a', active: false }), makeBill({ id: 'd', deletedAt: 5 })],
      NOW,
    );
    expect(r).toEqual([]);
  });

  it('produces stable ids that match the pattern', () => {
    const a = planBillReminders([makeBill()], NOW);
    const b = planBillReminders([makeBill()], NOW);
    expect(a.map((x) => x.id)).toEqual(b.map((x) => x.id));
    for (const x of a) {
      expect(x.id).toMatch(/^bill:b1:\d{4}-\d{2}:(advance|due_day)$/);
    }
  });

  it('sorts by fireAt, breaking ties by id', () => {
    const bills = [
      makeBill({ id: 'z', dueDay: 20, remindDaysBefore: 0 }),
      makeBill({ id: 'a', dueDay: 20, remindDaysBefore: 0 }),
      makeBill({ id: 'm', dueDay: 10, remindDaysBefore: 0 }),
    ];
    const r = planBillReminders(bills, NOW, { months: 1 });
    expect(r.map((x) => x.billId)).toEqual(['m', 'a', 'z']);
  });

  it('respects limit, and defaults to 60', () => {
    expect(planBillReminders([makeBill()], NOW, { limit: 3 })).toHaveLength(3);
    const many = Array.from({ length: 40 }, (_, i) => makeBill({ id: `b${i}` }));
    expect(planBillReminders(many, NOW)).toHaveLength(60);
  });

  it('includes the formatted amount and uses the singular for 1 day', () => {
    const [advance] = planBillReminders([makeBill({ remindDaysBefore: 1 })], NOW);
    expect(advance.title).toBe('Meralco is due in 1 day');
    expect(advance.body).toContain('₱2,450.00');
  });

  it('includes the wallet from a Record or Map and omits it without a lookup', () => {
    const bill = makeBill();
    const fromRecord = planBillReminders([bill], NOW, {}, { w1: 'GCash' });
    const fromMap = planBillReminders([bill], NOW, {}, new Map([['w1', 'GCash']]));
    const without = planBillReminders([bill], NOW);
    expect(fromRecord[0].body).toBe(`${formatPeso(245000)} from GCash on Dec 15`);
    expect(fromMap[0].body).toBe(fromRecord[0].body);
    expect(without[0].body).toBe(`${formatPeso(245000)} on Dec 15`);
  });

  it('changes the window with options.months', () => {
    const bill = makeBill();
    expect(planBillReminders([bill], NOW, { months: 1 })).toHaveLength(2);
    expect(planBillReminders([bill], NOW, { months: 3 })).toHaveLength(6);
  });
});
