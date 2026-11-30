import { and, asc, count, eq, getTableColumns, isNull, max, or, sql } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import { MAX_AMOUNT_CENTAVOS, transactions, wallets, WALLET_TYPES, type Wallet } from '@/db/schema';
import type { Db } from '@/db/types';
import { fromZodIssues, NotFoundError, RuleError } from '@/lib/errors';
import { newId, now } from '@/lib/ids';

import { WALLET_COLOR_KEYS, WALLET_ICONS } from './wallet-options';

export const walletInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a wallet name').max(40, 'Use 40 characters or fewer'),
  type: z.enum(WALLET_TYPES),
  color: z.enum(WALLET_COLOR_KEYS),
  icon: z.enum(WALLET_ICONS),
  openingBalanceCentavos: z
    .number()
    .int()
    .min(0, 'Starting balance can’t be negative')
    .max(MAX_AMOUNT_CENTAVOS, 'Starting balance is too large'),
});

export type WalletInput = z.input<typeof walletInputSchema>;

export type WalletWithBalance = Wallet & { balanceCentavos: number };

function parse(input: WalletInput) {
  const result = walletInputSchema.safeParse(input);
  if (!result.success) {
    throw fromZodIssues(result.error.issues);
  }
  return result.data;
}

function getActive(db: Db, id: string): Wallet {
  const wallet = db
    .select()
    .from(wallets)
    .where(and(eq(wallets.id, id), isNull(wallets.deletedAt)))
    .get();
  if (!wallet) {
    throw new NotFoundError('Wallet');
  }
  return wallet;
}

function activeWalletCount(db: Db): number {
  return (
    db
      .select({ n: count() })
      .from(wallets)
      .where(and(isNull(wallets.deletedAt), eq(wallets.archived, false)))
      .get()?.n ?? 0
  );
}

export function createWallet(db: Db, input: WalletInput): Wallet {
  const data = parse(input);
  const nextOrder =
    (db
      .select({ m: max(wallets.sortOrder) })
      .from(wallets)
      .get()?.m ?? -1) + 1;
  const ts = now();
  const row = {
    id: newId(),
    ...data,
    archived: false,
    sortOrder: nextOrder,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  db.insert(wallets).values(row).run();
  emitChange('wallets');
  return row;
}

export function updateWallet(db: Db, id: string, input: WalletInput): void {
  getActive(db, id);
  const data = parse(input);
  db.update(wallets)
    .set({ ...data, updatedAt: now() })
    .where(eq(wallets.id, id))
    .run();
  emitChange('wallets');
}

export function setWalletArchived(db: Db, id: string, archived: boolean): void {
  const wallet = getActive(db, id);
  if (archived && !wallet.archived && activeWalletCount(db) <= 1) {
    throw new RuleError('You need at least one active wallet.');
  }
  db.update(wallets).set({ archived, updatedAt: now() }).where(eq(wallets.id, id)).run();
  emitChange('wallets');
}

export function countWalletTransactions(db: Db, id: string): number {
  return (
    db
      .select({ n: count() })
      .from(transactions)
      .where(
        and(
          or(eq(transactions.walletId, id), eq(transactions.toWalletId, id)),
          isNull(transactions.deletedAt),
        ),
      )
      .get()?.n ?? 0
  );
}

/** Soft-delete a wallet that has no transactions. Wallets with history must be archived instead (FR-07). */
export function deleteWallet(db: Db, id: string): void {
  const wallet = getActive(db, id);
  if (countWalletTransactions(db, id) > 0) {
    throw new RuleError('This wallet has transactions. Archive it instead.');
  }
  if (!wallet.archived && activeWalletCount(db) <= 1) {
    throw new RuleError('You need at least one active wallet.');
  }
  const ts = now();
  db.update(wallets).set({ deletedAt: ts, updatedAt: ts }).where(eq(wallets.id, id)).run();
  emitChange('wallets');
}

/**
 * Wallets with their balance, computed from transactions and never stored (FR-05):
 * opening balance + income − expenses − transfers out + transfers in.
 */
export function listWalletBalances(db: Db): WalletWithBalance[] {
  const balance = sql<number>`${wallets.openingBalanceCentavos} + coalesce(sum(
    case
      when ${transactions.type} = 'income' and ${transactions.walletId} = ${wallets.id} then ${transactions.amountCentavos}
      when ${transactions.walletId} = ${wallets.id} then -${transactions.amountCentavos}
      when ${transactions.toWalletId} = ${wallets.id} then ${transactions.amountCentavos}
      else 0
    end), 0)`.mapWith(Number);

  return db
    .select({ ...getTableColumns(wallets), balanceCentavos: balance })
    .from(wallets)
    .leftJoin(
      transactions,
      and(
        or(eq(transactions.walletId, wallets.id), eq(transactions.toWalletId, wallets.id)),
        isNull(transactions.deletedAt),
      ),
    )
    .where(isNull(wallets.deletedAt))
    .groupBy(wallets.id)
    .orderBy(asc(wallets.sortOrder), asc(wallets.createdAt))
    .all();
}

export function getWallet(db: Db, id: string): Wallet | undefined {
  return db
    .select()
    .from(wallets)
    .where(and(eq(wallets.id, id), isNull(wallets.deletedAt)))
    .get();
}

/** Sum of balances across active (not archived) wallets. */
export function totalBalance(list: readonly WalletWithBalance[]): number {
  return list.filter((w) => !w.archived).reduce((sum, w) => sum + w.balanceCentavos, 0);
}
