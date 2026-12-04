import { and, asc, count, eq, getTableColumns, isNull, max, or, sql } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import {
  CARD_NETWORKS,
  MAX_AMOUNT_CENTAVOS,
  transactions,
  wallets,
  WALLET_TYPES,
  type Wallet,
} from '@/db/schema';
import type { Db } from '@/db/types';
import { fromZodIssues, NotFoundError, RuleError } from '@/lib/errors';
import { newId, now } from '@/lib/ids';

import { WALLET_COLOR_KEYS, WALLET_ICONS } from './wallet-options';
import { BRAND_COLOR, getPreset } from './wallet-presets';

const nullable = <T extends z.ZodType>(schema: T) => schema.nullish().transform((v) => v ?? null);

/**
 * The opening balance is stored signed: 0 or more for most wallets, 0 or less for a credit card
 * (money owed). The form shows the owed amount as positive and converts before calling the repo.
 */
export const walletInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a wallet name').max(40, 'Use 40 characters or fewer'),
    type: z.enum(WALLET_TYPES),
    /** A card colour key, or 'brand' (the preset's gradient; needs a known presetId). */
    color: z.enum([...WALLET_COLOR_KEYS, BRAND_COLOR]),
    icon: z.enum(WALLET_ICONS),
    openingBalanceCentavos: z.number().int(),
    creditLimitCentavos: nullable(z.number().int()),
    presetId: nullable(z.string().min(1).max(60)),
    /** Bank and credit wallets only. */
    cardNetwork: nullable(z.enum(CARD_NETWORKS)),
    /** Bank and credit wallets only: exactly the last 4 digits, never the full number. */
    last4: nullable(z.string().regex(/^\d{4}$/, 'Enter exactly 4 digits')),
  })
  .superRefine((value, ctx) => {
    const opening = value.openingBalanceCentavos;
    const isCredit = value.type === 'credit';
    const addIssue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (isCredit) {
      if (opening > 0) {
        addIssue('openingBalanceCentavos', 'Amount owed can’t be negative');
      } else if (opening < -MAX_AMOUNT_CENTAVOS) {
        addIssue('openingBalanceCentavos', 'Amount owed is too large');
      }
    } else if (opening < 0) {
      addIssue('openingBalanceCentavos', 'Starting balance can’t be negative');
    } else if (opening > MAX_AMOUNT_CENTAVOS) {
      addIssue('openingBalanceCentavos', 'Starting balance is too large');
    }

    const limit = value.creditLimitCentavos;
    if (limit !== null) {
      if (!isCredit) {
        addIssue('creditLimitCentavos', 'Only credit cards have a credit limit');
      } else if (limit < 1) {
        addIssue('creditLimitCentavos', 'Credit limit must be more than ₱0');
      } else if (limit > MAX_AMOUNT_CENTAVOS) {
        addIssue('creditLimitCentavos', 'Credit limit is too large');
      }
    }

    if (value.color === BRAND_COLOR && !getPreset(value.presetId)) {
      addIssue('color', 'Brand colour needs a bank or e-wallet from the list');
    }

    const isCard = value.type === 'bank' || isCredit;
    if (value.cardNetwork !== null && !isCard) {
      addIssue('cardNetwork', 'Only bank and credit card wallets have a card network');
    }
    if (value.last4 !== null && !isCard) {
      addIssue('last4', 'Only bank and credit card wallets have last 4 digits');
    }
  });

export type WalletInput = z.input<typeof walletInputSchema>;

export type WalletWithBalance = Wallet & { balanceCentavos: number };

/** Credit left on a card: limit + balance (the balance is negative when money is owed). Null without a limit. */
export function availableCreditCentavos(wallet: {
  creditLimitCentavos: number | null;
  balanceCentavos: number;
}): number | null {
  return wallet.creditLimitCentavos === null
    ? null
    : wallet.creditLimitCentavos + wallet.balanceCentavos;
}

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
  const current = getActive(db, id);
  // Leaving the credit type clears the limit instead of failing validation.
  const data = parse(
    current.type === 'credit' && input.type !== 'credit'
      ? { ...input, creditLimitCentavos: null }
      : input,
  );
  const crossesCredit =
    current.type !== data.type && (current.type === 'credit' || data.type === 'credit');
  if (crossesCredit && countWalletTransactions(db, id) > 0) {
    throw new RuleError(
      'This wallet has transactions, so its type can’t change to or from Credit card. Create a new wallet instead.',
    );
  }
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
