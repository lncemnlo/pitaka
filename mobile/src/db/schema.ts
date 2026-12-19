/**
 * Local database schema (SQLite via Drizzle). See docs/SPEC.md §9.
 *
 * Conventions:
 * - IDs are UUID strings generated on the phone, so rows can sync later (v2).
 * - Money is always integer centavos. Never REAL.
 * - Timestamps are Unix epoch milliseconds.
 * - Rows are soft-deleted with `deleted_at` so deletes can sync too.
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/** ₱10,000,000.00 in centavos: the largest amount the app accepts (FR-02). */
export const MAX_AMOUNT_CENTAVOS = 1_000_000_000;

export const WALLET_TYPES = ['cash', 'ewallet', 'bank', 'other', 'credit'] as const;
export const CARD_NETWORKS = ['visa', 'mastercard', 'jcb', 'amex'] as const;
export const CATEGORY_KINDS = ['expense', 'income'] as const;
export const TRANSACTION_TYPES = ['expense', 'income', 'transfer'] as const;
export const TRANSACTION_SOURCES = ['manual', 'bill', 'receipt_scan'] as const;

const timestamps = {
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  deletedAt: integer('deleted_at'),
};

export const wallets = sqliteTable(
  'wallets',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    type: text('type', { enum: WALLET_TYPES }).notNull(),
    color: text('color').notNull(),
    icon: text('icon').notNull(),
    /** Negative for a credit card (money owed); 0 or more for every other type. */
    openingBalanceCentavos: integer('opening_balance_centavos').notNull().default(0),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
    /** Credit cards only: the card's limit. Null when unknown or not a credit card. */
    creditLimitCentavos: integer('credit_limit_centavos'),
    /** The bank / e-wallet preset this wallet started from (wallet-presets.ts). Null for custom wallets. */
    presetId: text('preset_id'),
    /** Bank and credit wallets only: shown as plain text on the card. */
    cardNetwork: text('card_network', { enum: CARD_NETWORKS }),
    /** Bank and credit wallets only: the last 4 digits, to tell cards apart. Never the full number. */
    last4: text('last4'),
  },
  (t) => [
    check('wallets_name_length', sql`length(trim(${t.name})) between 1 and 40`),
    check('wallets_type', sql`${t.type} in ('cash', 'ewallet', 'bank', 'other', 'credit')`),
    check(
      'wallets_opening_balance',
      sql`(${t.type} = 'credit' and ${t.openingBalanceCentavos} between -${sql.raw(String(MAX_AMOUNT_CENTAVOS))} and 0)
        or (${t.type} <> 'credit' and ${t.openingBalanceCentavos} between 0 and ${sql.raw(String(MAX_AMOUNT_CENTAVOS))})`,
    ),
    check(
      'wallets_credit_limit',
      sql`${t.creditLimitCentavos} is null
        or (${t.type} = 'credit' and ${t.creditLimitCentavos} between 1 and ${sql.raw(String(MAX_AMOUNT_CENTAVOS))})`,
    ),
    check(
      'wallets_card_network',
      sql`${t.cardNetwork} is null
        or (${t.cardNetwork} in ('visa', 'mastercard', 'jcb', 'amex') and ${t.type} in ('bank', 'credit'))`,
    ),
    check(
      'wallets_last4',
      sql`${t.last4} is null
        or (length(${t.last4}) = 4 and ${t.last4} not glob '*[^0-9]*' and ${t.type} in ('bank', 'credit'))`,
    ),
  ],
);

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    kind: text('kind', { enum: CATEGORY_KINDS }).notNull(),
    icon: text('icon').notNull(),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check('categories_name_length', sql`length(trim(${t.name})) between 1 and 30`),
    check('categories_kind', sql`${t.kind} in ('expense', 'income')`),
    // One active category per name within a kind, ignoring case ("Food" = "food").
    uniqueIndex('categories_kind_name_unique')
      .on(t.kind, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} is null`),
  ],
);

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    amountCentavos: integer('amount_centavos').notNull(),
    walletId: text('wallet_id')
      .notNull()
      .references(() => wallets.id),
    toWalletId: text('to_wallet_id').references(() => wallets.id),
    categoryId: text('category_id').references(() => categories.id),
    note: text('note'),
    occurredAt: integer('occurred_at').notNull(),
    source: text('source', { enum: TRANSACTION_SOURCES }).notNull().default('manual'),
    billId: text('bill_id'),
    ...timestamps,
  },
  (t) => [
    check(
      'transactions_amount',
      sql`${t.amountCentavos} > 0 and ${t.amountCentavos} <= ${sql.raw(String(MAX_AMOUNT_CENTAVOS))}`,
    ),
    // FR-03 / FR-04: expenses and income need a category and no destination wallet;
    // transfers need a different destination wallet and no category.
    check(
      'transactions_shape',
      sql`(${t.type} in ('expense', 'income') and ${t.categoryId} is not null and ${t.toWalletId} is null)
        or (${t.type} = 'transfer' and ${t.categoryId} is null and ${t.toWalletId} is not null and ${t.toWalletId} <> ${t.walletId})`,
    ),
    check('transactions_note_length', sql`${t.note} is null or length(${t.note}) <= 200`),
    index('transactions_occurred_at_idx').on(t.occurredAt),
    index('transactions_wallet_idx').on(t.walletId),
    index('transactions_to_wallet_idx').on(t.toWalletId),
    index('transactions_category_idx').on(t.categoryId),
    index('transactions_updated_at_idx').on(t.updatedAt),
  ],
);

/**
 * A monthly spending limit for one expense category (FR-08). It applies to every month
 * until changed, so there is one active row per category.
 */
export const budgets = sqliteTable(
  'budgets',
  {
    id: text('id').primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    amountCentavos: integer('amount_centavos').notNull(),
    ...timestamps,
  },
  (t) => [
    check(
      'budgets_amount',
      sql`${t.amountCentavos} > 0 and ${t.amountCentavos} <= ${sql.raw(String(MAX_AMOUNT_CENTAVOS))}`,
    ),
    uniqueIndex('budgets_category_unique')
      .on(t.categoryId)
      .where(sql`${t.deletedAt} is null`),
  ],
);

/**
 * A recurring bill (FR-10). `due_day` is 1–31; short months use their last day (handled in
 * features/bills/due-dates.ts). `last_paid_month` is 'YYYY-MM' of the latest month marked paid.
 */
export const bills = sqliteTable(
  'bills',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    amountCentavos: integer('amount_centavos').notNull(),
    walletId: text('wallet_id')
      .notNull()
      .references(() => wallets.id),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    dueDay: integer('due_day').notNull(),
    remindDaysBefore: integer('remind_days_before').notNull().default(1),
    lastPaidMonth: text('last_paid_month'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check(
      'bills_amount',
      sql`${t.amountCentavos} > 0 and ${t.amountCentavos} <= ${sql.raw(String(MAX_AMOUNT_CENTAVOS))}`,
    ),
    check('bills_due_day', sql`${t.dueDay} between 1 and 31`),
    check('bills_remind_days', sql`${t.remindDaysBefore} between 0 and 7`),
    check('bills_name_length', sql`length(${t.name}) between 1 and 60`),
    check(
      'bills_last_paid_month',
      sql`${t.lastPaidMonth} is null or ${t.lastPaidMonth} glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]'`,
    ),
  ],
);

/** Local-only key/value settings (never synced). */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/**
 * What the server has: the `updated_at` each record had when it last matched the server. A record
 * whose own `updated_at` differs, or that isn't listed, still has to be sent. Local only.
 */
export const syncedRows = sqliteTable(
  'synced_rows',
  {
    tableName: text('table_name').notNull(),
    id: text('id').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.tableName, t.id] })],
);

export type Wallet = typeof wallets.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type Bill = typeof bills.$inferSelect;
export type NewBill = typeof bills.$inferInsert;
export type WalletType = (typeof WALLET_TYPES)[number];
export type CategoryKind = (typeof CATEGORY_KINDS)[number];
