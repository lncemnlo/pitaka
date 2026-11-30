import { groupByDay } from '../group-by-day';

const at = (d: number, h: number) => new Date(2026, 10, d, h).getTime();
const now = at(30, 18);

describe('groupByDay', () => {
  it('groups by local day, keeps order, and nets income against expenses', () => {
    const groups = groupByDay(
      [
        { type: 'expense' as const, amountCentavos: 18900, occurredAt: at(30, 12) },
        { type: 'expense' as const, amountCentavos: 2600, occurredAt: at(30, 8) },
        { type: 'income' as const, amountCentavos: 600000, occurredAt: at(29, 9) },
        { type: 'transfer' as const, amountCentavos: 50000, occurredAt: at(29, 8) },
        { type: 'expense' as const, amountCentavos: 100, occurredAt: at(27, 8) },
      ],
      now,
    );
    expect(groups.map((g) => [g.label, g.netCentavos, g.items.length])).toEqual([
      ['Today', -21500, 2],
      ['Yesterday', 600000, 2],
      ['Fri, 27 Nov', -100, 1],
    ]);
  });

  it('returns nothing for no transactions', () => {
    expect(groupByDay([], now)).toEqual([]);
  });
});
