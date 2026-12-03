import { and, asc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import {
  bills,
  categories,
  MAX_AMOUNT_CENTAVOS,
  transactions,
  wallets,
  type Bill,
  type Transaction,
} from '@/db/schema';
import type { Db } from '@/db/types';
import { buildTransactionRow } from '@/features/transactions/transaction-repo';
import type { MonthRef } from '@/lib/dates';
import { fromZodIssues, NotFoundError, ValidationError } from '@/lib/errors';
import { newId, now } from '@/lib/ids';

export const billInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a bill name').max(60, 'Use 60 characters or fewer'),
  amountCentavos: z
    .number()
    .int()
    .min(1, 'Enter an amount')
    .max(MAX_AMOUNT_CENTAVOS, 'That amount is too large'),
  walletId: z.string().min(1, 'Choose a wallet'),
  categoryId: z.string().min(1, 'Choose a category'),
  dueDay: z.number().int().min(1, 'Choose a day from 1 to 31').max(31, 'Choose a day from 1 to 31'),
  remindDaysBefore: z.number().int().min(0, 'Choose 0 to 7 days').max(7, 'Choose 0 to 7 days'),
});

export type BillInput = z.input<typeof billInputSchema>;

function parse(input: BillInput) {
  const result = billInputSchema.safeParse(input);
  if (!result.success) {
    throw fromZodIssues(result.error.issues);
  }
  return result.data;
}

function getActive(db: Db, id: string): Bill {
  const bill = db
    .select()
    .from(bills)
    .where(and(eq(bills.id, id), isNull(bills.deletedAt)))
    .get();
  if (!bill) {
    throw new NotFoundError('Bill');
  }
  return bill;
}

/** The wallet and category must exist, be visible and (for the category) be an expense one. */
function assertRefs(db: Db, walletId: string, categoryId: string): void {
  const wallet = db
    .select()
    .from(wallets)
    .where(and(eq(wallets.id, walletId), isNull(wallets.deletedAt)))
    .get();
  if (!wallet || wallet.archived) {
    throw new ValidationError('Choose a wallet', { walletId: 'Choose a wallet' });
  }
  const category = db
    .select()
    .from(categories)
    .where(and(eq(categories.id, categoryId), isNull(categories.deletedAt)))
    .get();
  if (!category || category.kind !== 'expense' || category.archived) {
    throw new ValidationError('Choose an expense category', {
      categoryId: 'Choose an expense category',
    });
  }
}

export function createBill(db: Db, input: BillInput): Bill {
  const data = parse(input);
  assertRefs(db, data.walletId, data.categoryId);
  const ts = now();
  const row: Bill = {
    id: newId(),
    ...data,
    lastPaidMonth: null,
    active: true,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  db.insert(bills).values(row).run();
  emitChange('bills');
  return row;
}

/** Edit a bill's details. Never touches `lastPaidMonth`. */
export function updateBill(db: Db, id: string, input: BillInput): void {
  getActive(db, id);
  const data = parse(input);
  assertRefs(db, data.walletId, data.categoryId);
  db.update(bills)
    .set({ ...data, updatedAt: now() })
    .where(eq(bills.id, id))
    .run();
  emitChange('bills');
}

export function setBillActive(db: Db, id: string, active: boolean): void {
  getActive(db, id);
  db.update(bills).set({ active, updatedAt: now() }).where(eq(bills.id, id)).run();
  emitChange('bills');
}

/** Soft delete (FR-06 style) so the delete can sync later. */
export function deleteBill(db: Db, id: string): void {
  getActive(db, id);
  const ts = now();
  db.update(bills).set({ deletedAt: ts, updatedAt: ts }).where(eq(bills.id, id)).run();
  emitChange('bills');
}

export function listBills(db: Db, options: { includeInactive?: boolean } = {}): Bill[] {
  const filters = [isNull(bills.deletedAt)];
  if (!options.includeInactive) {
    filters.push(eq(bills.active, true));
  }
  return db
    .select()
    .from(bills)
    .where(and(...filters))
    .orderBy(asc(bills.dueDay), asc(bills.name))
    .all();
}

function monthKey({ year, month }: MonthRef): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/** True when the bill was marked paid for that month. `month.month` is 0–11. */
export function isPaidFor(bill: Pick<Bill, 'lastPaidMonth'>, month: MonthRef): boolean {
  return bill.lastPaidMonth === monthKey(month);
}

export type BillPaymentOverrides = {
  amountCentavos?: number;
  walletId?: string;
  categoryId?: string;
  note?: string;
  occurredAt?: number;
};

/**
 * FR-11: record the bill as an expense and mark the month paid, in one database transaction.
 * Overrides win over the bill's own values. The quick-add default wallet is left alone.
 */
export function markBillPaid(
  db: Db,
  billId: string,
  month: MonthRef,
  overrides: BillPaymentOverrides = {},
): Transaction {
  const bill = getActive(db, billId);
  if (!bill.active) {
    throw new ValidationError('This bill is turned off');
  }
  if (isPaidFor(bill, month)) {
    throw new ValidationError('This bill is already paid for that month');
  }

  const row = db.transaction((tx) => {
    const txDb = tx as unknown as Db;
    const expense = buildTransactionRow(
      txDb,
      {
        type: 'expense',
        amountCentavos: overrides.amountCentavos ?? bill.amountCentavos,
        walletId: overrides.walletId ?? bill.walletId,
        categoryId: overrides.categoryId ?? bill.categoryId,
        note: overrides.note ?? bill.name,
        occurredAt: overrides.occurredAt ?? now(),
      },
      { source: 'bill', billId: bill.id },
    );
    txDb.insert(transactions).values(expense).run();
    txDb
      .update(bills)
      .set({ lastPaidMonth: monthKey(month), updatedAt: now() })
      .where(eq(bills.id, bill.id))
      .run();
    return expense;
  });

  emitChange('transactions', 'bills');
  return row;
}

/** Clear the paid month. The expense stays; the user deletes it separately if they want. */
export function unmarkBillPaid(db: Db, billId: string): void {
  getActive(db, billId);
  db.update(bills).set({ lastPaidMonth: null, updatedAt: now() }).where(eq(bills.id, billId)).run();
  emitChange('bills');
}
