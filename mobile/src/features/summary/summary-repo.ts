import { and, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm';

import { categories, transactions } from '@/db/schema';
import type { Db } from '@/db/types';
import { monthRange, type MonthRef } from '@/lib/dates';

export type CategorySpending = {
  categoryId: string;
  name: string;
  icon: string;
  totalCentavos: number;
};

/** Spending per category in a month, largest first (F7). */
export function spendingByCategory(db: Db, month: MonthRef): CategorySpending[] {
  const { from, to } = monthRange(month);
  const total = sql<number>`sum(${transactions.amountCentavos})`.mapWith(Number);
  return db
    .select({
      categoryId: categories.id,
      name: categories.name,
      icon: categories.icon,
      totalCentavos: total,
    })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(
      and(
        eq(transactions.type, 'expense'),
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, from),
        lt(transactions.occurredAt, to),
      ),
    )
    .groupBy(categories.id)
    .orderBy(desc(total), categories.sortOrder)
    .all();
}

export function daysInMonth({ year, month }: MonthRef): number {
  return new Date(year, month + 1, 0).getDate();
}

/**
 * Spending per day of a month: index 0 is the 1st. Days are bucketed in local time in JS,
 * because SQLite doesn't know the phone's time zone.
 */
export function bucketByDay(
  rows: readonly { amountCentavos: number; occurredAt: number }[],
  month: MonthRef,
): number[] {
  const days = new Array<number>(daysInMonth(month)).fill(0);
  for (const row of rows) {
    const d = new Date(row.occurredAt);
    if (d.getFullYear() === month.year && d.getMonth() === month.month) {
      days[d.getDate() - 1] += row.amountCentavos;
    }
  }
  return days;
}

export function dailySpending(db: Db, month: MonthRef): number[] {
  const { from, to } = monthRange(month);
  const rows = db
    .select({ amountCentavos: transactions.amountCentavos, occurredAt: transactions.occurredAt })
    .from(transactions)
    .where(
      and(
        eq(transactions.type, 'expense'),
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, from),
        lt(transactions.occurredAt, to),
      ),
    )
    .all();
  return bucketByDay(rows, month);
}
