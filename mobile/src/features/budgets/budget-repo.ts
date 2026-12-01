import { and, asc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import { budgets, categories, MAX_AMOUNT_CENTAVOS, transactions, type Budget } from '@/db/schema';
import { getSetting, setSetting } from '@/db/settings-repo';
import type { Db } from '@/db/types';
import { monthOf, monthRange, type MonthRef } from '@/lib/dates';
import { fromZodIssues, ValidationError } from '@/lib/errors';
import { newId, now } from '@/lib/ids';

export const budgetInputSchema = z.object({
  categoryId: z.string().min(1, 'Choose a category'),
  amountCentavos: z
    .number()
    .int()
    .min(1, 'Enter a budget amount')
    .max(MAX_AMOUNT_CENTAVOS, 'That amount is too large'),
});

export type BudgetInput = z.input<typeof budgetInputSchema>;

/** ok below 80%, warning from 80%, over from 100% (DESIGN.md ProgressBar). */
export type BudgetLevel = 'ok' | 'warning' | 'over';

export function budgetLevel(spentCentavos: number, budgetCentavos: number): BudgetLevel {
  // Integer maths: spent / budget >= 0.8  ⇔  spent * 5 >= budget * 4.
  if (spentCentavos >= budgetCentavos) {
    return 'over';
  }
  if (spentCentavos * 5 >= budgetCentavos * 4) {
    return 'warning';
  }
  return 'ok';
}

export function getBudget(db: Db, categoryId: string): Budget | undefined {
  return db
    .select()
    .from(budgets)
    .where(and(eq(budgets.categoryId, categoryId), isNull(budgets.deletedAt)))
    .get();
}

/** Create or change the monthly budget for an expense category (FR-08). */
export function setBudget(db: Db, input: BudgetInput): Budget {
  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) {
    throw fromZodIssues(parsed.error.issues);
  }
  const { categoryId, amountCentavos } = parsed.data;
  const category = db
    .select()
    .from(categories)
    .where(and(eq(categories.id, categoryId), isNull(categories.deletedAt)))
    .get();
  if (!category || category.kind !== 'expense' || category.archived) {
    throw new ValidationError('Choose an expense category', { categoryId: 'Choose a category' });
  }

  const ts = now();
  const existing = getBudget(db, categoryId);
  if (existing) {
    db.update(budgets)
      .set({ amountCentavos, updatedAt: ts })
      .where(eq(budgets.id, existing.id))
      .run();
    emitChange('budgets');
    return { ...existing, amountCentavos, updatedAt: ts };
  }
  const row: Budget = {
    id: newId(),
    categoryId,
    amountCentavos,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  db.insert(budgets).values(row).run();
  emitChange('budgets');
  return row;
}

export function removeBudget(db: Db, categoryId: string): void {
  const ts = now();
  db.update(budgets)
    .set({ deletedAt: ts, updatedAt: ts })
    .where(and(eq(budgets.categoryId, categoryId), isNull(budgets.deletedAt)))
    .run();
  emitChange('budgets');
}

/** Expense totals per category for a range. */
export function spentByCategory(db: Db, from: number, to: number): Map<string, number> {
  const rows = db
    .select({
      categoryId: transactions.categoryId,
      total: sql<number>`sum(${transactions.amountCentavos})`.mapWith(Number),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.type, 'expense'),
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, from),
        lt(transactions.occurredAt, to),
      ),
    )
    .groupBy(transactions.categoryId)
    .all();
  return new Map(rows.map((r) => [r.categoryId ?? '', r.total]));
}

export type BudgetProgress = {
  categoryId: string;
  name: string;
  icon: string;
  budgetCentavos: number;
  spentCentavos: number;
  /** Negative when over budget. */
  leftCentavos: number;
  level: BudgetLevel;
};

/**
 * Every budget with what was spent against it in a month. Budgets of hidden categories are
 * left out. Most-used budgets (highest share spent) come first so problems are on top.
 */
export function listBudgetProgress(db: Db, month: MonthRef): BudgetProgress[] {
  const { from, to } = monthRange(month);
  const spent = spentByCategory(db, from, to);
  const rows = db
    .select({
      categoryId: budgets.categoryId,
      name: categories.name,
      icon: categories.icon,
      budgetCentavos: budgets.amountCentavos,
    })
    .from(budgets)
    .innerJoin(categories, eq(categories.id, budgets.categoryId))
    .where(
      and(isNull(budgets.deletedAt), isNull(categories.deletedAt), eq(categories.archived, false)),
    )
    .orderBy(asc(categories.sortOrder))
    .all();

  return rows
    .map((r) => {
      const spentCentavos = spent.get(r.categoryId) ?? 0;
      return {
        ...r,
        spentCentavos,
        leftCentavos: r.budgetCentavos - spentCentavos,
        level: budgetLevel(spentCentavos, r.budgetCentavos),
      };
    })
    .sort((a, b) => b.spentCentavos / b.budgetCentavos - a.spentCentavos / a.budgetCentavos);
}

export function sumBudgets(progress: readonly BudgetProgress[]) {
  const budgetCentavos = progress.reduce((sum, p) => sum + p.budgetCentavos, 0);
  const spentCentavos = progress.reduce((sum, p) => sum + p.spentCentavos, 0);
  return { budgetCentavos, spentCentavos, leftCentavos: budgetCentavos - spentCentavos };
}

export type BudgetAlert = {
  threshold: 80 | 100;
  categoryName: string;
  budgetCentavos: number;
  spentCentavos: number;
};

function monthKey({ year, month }: MonthRef): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/**
 * After an expense is saved, check whether its category's budget just reached 80% or 100%
 * for that month. Each alert fires once per category per month (FR-09): the highest
 * threshold already shown is remembered in settings.
 */
export function checkBudgetAlert(
  db: Db,
  categoryId: string | null,
  occurredAt: number,
): BudgetAlert | null {
  if (!categoryId) {
    return null;
  }
  const budget = getBudget(db, categoryId);
  if (!budget) {
    return null;
  }
  const month = monthOf(occurredAt);
  const { from, to } = monthRange(month);
  const spentCentavos = spentByCategory(db, from, to).get(categoryId) ?? 0;
  const level = budgetLevel(spentCentavos, budget.amountCentavos);
  if (level === 'ok') {
    return null;
  }
  const threshold = level === 'over' ? 100 : 80;
  const key = `budget_alert:${categoryId}:${monthKey(month)}`;
  if (Number(getSetting(db, key) ?? 0) >= threshold) {
    return null;
  }
  setSetting(db, key, String(threshold));
  const category = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  return {
    threshold,
    categoryName: category?.name ?? 'This category',
    budgetCentavos: budget.amountCentavos,
    spentCentavos,
  };
}
