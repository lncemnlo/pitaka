import { dayKey, dayLabel } from '@/lib/dates';

type Groupable = {
  type: 'expense' | 'income' | 'transfer';
  amountCentavos: number;
  occurredAt: number;
};

export type DayGroup<T> = {
  key: string;
  label: string;
  /** Income minus expenses for the day. Transfers move money but don't change it. */
  netCentavos: number;
  items: T[];
};

/** Group transactions (already sorted newest first) into days, keeping their order. */
export function groupByDay<T extends Groupable>(
  items: readonly T[],
  now = Date.now(),
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const item of items) {
    const key = dayKey(item.occurredAt);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, label: dayLabel(item.occurredAt, now), netCentavos: 0, items: [] };
      groups.push(group);
    }
    group.items.push(item);
    if (item.type === 'income') {
      group.netCentavos += item.amountCentavos;
    } else if (item.type === 'expense') {
      group.netCentavos -= item.amountCentavos;
    }
  }
  return groups;
}
