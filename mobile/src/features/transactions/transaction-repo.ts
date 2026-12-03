import { aliasedTable, and, desc, eq, gte, isNull, lt, or, sql, count } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import {
  categories,
  MAX_AMOUNT_CENTAVOS,
  transactions,
  TRANSACTION_TYPES,
  wallets,
  type CategoryKind,
  type Transaction,
} from '@/db/schema';
import { getSetting, setSetting } from '@/db/settings-repo';
import type { Db } from '@/db/types';
import { fromZodIssues, NotFoundError, ValidationError } from '@/lib/errors';
import { newId, now } from '@/lib/ids';

export const LAST_WALLET_KEY = 'last_wallet_id';

export const transactionInputSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amountCentavos: z
    .number()
    .int()
    .min(1, 'Enter an amount')
    .max(MAX_AMOUNT_CENTAVOS, 'That amount is too large'),
  walletId: z.string().min(1, 'Choose a wallet'),
  toWalletId: z.string().nullable().default(null),
  categoryId: z.string().nullable().default(null),
  note: z
    .string()
    .trim()
    .max(200, 'Keep the note to 200 characters')
    .nullable()
    .default(null)
    .transform((n) => (n ? n : null)),
  occurredAt: z.number().int(),
});

export type TransactionInput = z.input<typeof transactionInputSchema>;
type ParsedInput = z.output<typeof transactionInputSchema>;

function activeWallet(db: Db, id: string, allowArchived: boolean) {
  const wallet = db
    .select()
    .from(wallets)
    .where(and(eq(wallets.id, id), isNull(wallets.deletedAt)))
    .get();
  if (!wallet || (wallet.archived && !allowArchived)) {
    return undefined;
  }
  return wallet;
}

/**
 * Validate input plus the rules that span tables (FR-03, FR-04): the category's kind must
 * match the type, and wallets must exist and not be archived. When editing, the wallets and
 * category the transaction already uses stay allowed even if archived since.
 */
function validate(db: Db, input: TransactionInput, existing?: Transaction): ParsedInput {
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) {
    throw fromZodIssues(parsed.error.issues);
  }
  const data = parsed.data;
  const errors: Record<string, string> = {};

  if (!activeWallet(db, data.walletId, data.walletId === existing?.walletId)) {
    errors.walletId = 'Choose a wallet';
  }

  if (data.type === 'transfer') {
    if (!data.toWalletId) {
      errors.toWalletId = 'Choose where the money goes';
    } else if (data.toWalletId === data.walletId) {
      errors.toWalletId = 'Choose a different wallet';
    } else if (!activeWallet(db, data.toWalletId, data.toWalletId === existing?.toWalletId)) {
      errors.toWalletId = 'Choose where the money goes';
    }
    data.categoryId = null;
  } else {
    data.toWalletId = null;
    const category = data.categoryId
      ? db
          .select()
          .from(categories)
          .where(and(eq(categories.id, data.categoryId), isNull(categories.deletedAt)))
          .get()
      : undefined;
    const allowHidden = data.categoryId === existing?.categoryId;
    if (!category || category.kind !== data.type || (category.archived && !allowHidden)) {
      errors.categoryId = 'Choose a category';
    }
  }

  if (Object.keys(errors).length > 0) {
    const messages = Object.values(errors);
    throw new ValidationError(
      messages.length === 1 ? messages[0] : 'Check the highlighted fields',
      errors,
    );
  }
  return data;
}

/**
 * Validate and build a new transaction row without saving it, so a caller can insert it
 * inside its own database transaction (e.g. marking a bill paid).
 */
export function buildTransactionRow(
  db: Db,
  input: TransactionInput,
  origin: { source: Transaction['source']; billId: string | null } = {
    source: 'manual',
    billId: null,
  },
): Transaction {
  const data = validate(db, input);
  const ts = now();
  return {
    id: newId(),
    ...data,
    source: origin.source,
    billId: origin.billId,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
}

export function createTransaction(db: Db, input: TransactionInput): Transaction {
  const row = buildTransactionRow(db, input);
  db.insert(transactions).values(row).run();
  setSetting(db, LAST_WALLET_KEY, row.walletId);
  emitChange('transactions');
  return row;
}

export function getTransaction(db: Db, id: string): Transaction | undefined {
  return db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)))
    .get();
}

export function updateTransaction(db: Db, id: string, input: TransactionInput): void {
  const existing = getTransaction(db, id);
  if (!existing) {
    throw new NotFoundError('Transaction');
  }
  const data = validate(db, input, existing);
  db.update(transactions)
    .set({ ...data, updatedAt: now() })
    .where(eq(transactions.id, id))
    .run();
  emitChange('transactions');
}

/** Soft delete (FR-06). Returns the id so the caller can offer Undo. */
export function deleteTransaction(db: Db, id: string): void {
  if (!getTransaction(db, id)) {
    throw new NotFoundError('Transaction');
  }
  const ts = now();
  db.update(transactions)
    .set({ deletedAt: ts, updatedAt: ts })
    .where(eq(transactions.id, id))
    .run();
  emitChange('transactions');
}

/** Undo a delete. */
export function restoreTransaction(db: Db, id: string): void {
  db.update(transactions)
    .set({ deletedAt: null, updatedAt: now() })
    .where(eq(transactions.id, id))
    .run();
  emitChange('transactions');
}

/** The wallet used last, if it's still active; otherwise the first active wallet. */
export function defaultWalletId(db: Db): string | undefined {
  const last = getSetting(db, LAST_WALLET_KEY);
  if (last && activeWallet(db, last, false)) {
    return last;
  }
  return db
    .select({ id: wallets.id })
    .from(wallets)
    .where(and(isNull(wallets.deletedAt), eq(wallets.archived, false)))
    .orderBy(wallets.sortOrder)
    .get()?.id;
}

/** Active categories of a kind, most used in the last 90 days first, then in list order. */
export function categoriesByUsage(db: Db, kind: CategoryKind, at: number = now()) {
  const since = at - 90 * 24 * 60 * 60 * 1000;
  const uses = sql<number>`count(${transactions.id})`.mapWith(Number);
  return db
    .select({
      id: categories.id,
      name: categories.name,
      icon: categories.icon,
      uses,
    })
    .from(categories)
    .leftJoin(
      transactions,
      and(
        eq(transactions.categoryId, categories.id),
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, since),
      ),
    )
    .where(
      and(eq(categories.kind, kind), eq(categories.archived, false), isNull(categories.deletedAt)),
    )
    .groupBy(categories.id)
    .orderBy(desc(uses), categories.sortOrder)
    .all();
}

export type TransactionFilter = {
  from?: number;
  to?: number;
  walletId?: string;
  categoryId?: string;
  search?: string;
  limit?: number;
};

export type TransactionListItem = Transaction & {
  categoryName: string | null;
  categoryIcon: string | null;
  walletName: string;
  toWalletName: string | null;
};

const toWallets = aliasedTable(wallets, 'to_wallets');

/** Transactions with names for display, newest first. */
export function listTransactions(db: Db, filter: TransactionFilter = {}): TransactionListItem[] {
  const conditions = [isNull(transactions.deletedAt)];
  if (filter.from !== undefined) {
    conditions.push(gte(transactions.occurredAt, filter.from));
  }
  if (filter.to !== undefined) {
    conditions.push(lt(transactions.occurredAt, filter.to));
  }
  if (filter.walletId) {
    conditions.push(
      or(eq(transactions.walletId, filter.walletId), eq(transactions.toWalletId, filter.walletId))!,
    );
  }
  if (filter.categoryId) {
    conditions.push(eq(transactions.categoryId, filter.categoryId));
  }
  const search = filter.search?.trim().toLowerCase();
  if (search) {
    // Escape LIKE wildcards so "50%" searches for the text "50%".
    const pattern = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(
      or(
        sql`lower(coalesce(${transactions.note}, '')) like ${pattern} escape '\\'`,
        sql`lower(coalesce(${categories.name}, '')) like ${pattern} escape '\\'`,
        sql`lower(${wallets.name}) like ${pattern} escape '\\'`,
        sql`lower(coalesce(${toWallets.name}, '')) like ${pattern} escape '\\'`,
      )!,
    );
  }

  const query = db
    .select({
      id: transactions.id,
      type: transactions.type,
      amountCentavos: transactions.amountCentavos,
      walletId: transactions.walletId,
      toWalletId: transactions.toWalletId,
      categoryId: transactions.categoryId,
      note: transactions.note,
      occurredAt: transactions.occurredAt,
      source: transactions.source,
      billId: transactions.billId,
      createdAt: transactions.createdAt,
      updatedAt: transactions.updatedAt,
      deletedAt: transactions.deletedAt,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      walletName: wallets.name,
      toWalletName: toWallets.name,
    })
    .from(transactions)
    .innerJoin(wallets, eq(wallets.id, transactions.walletId))
    .leftJoin(toWallets, eq(toWallets.id, transactions.toWalletId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt));

  return (filter.limit ? query.limit(filter.limit) : query).all();
}

/** Income and expense totals for a range. Transfers are not income or spending. */
export function totalsForRange(db: Db, from: number, to: number) {
  const rows = db
    .select({
      type: transactions.type,
      total: sql<number>`sum(${transactions.amountCentavos})`.mapWith(Number),
      n: count(),
    })
    .from(transactions)
    .where(
      and(
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, from),
        lt(transactions.occurredAt, to),
      ),
    )
    .groupBy(transactions.type)
    .all();
  const get = (type: string) => rows.find((r) => r.type === type)?.total ?? 0;
  return { incomeCentavos: get('income'), expenseCentavos: get('expense') };
}
