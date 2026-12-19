/** Records as the API sends them: the phone's own rows, with the database's column names. */
import { getTableColumns } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';
import { z } from 'zod';

import { bills, budgets, categories, transactions, wallets } from '@/db/schema';

/** In this order, a record always comes after the wallets and categories it uses. */
export const SYNCED = { wallets, categories, transactions, budgets, bills } as const;
export type SyncedTable = keyof typeof SYNCED;
export const SYNCED_NAMES = Object.keys(SYNCED) as SyncedTable[];

/** What every synced table has. */
export type Row = {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
} & Record<string, unknown>;

function columnSchema(column: SQLiteColumn): z.ZodType {
  const base =
    column.dataType === 'boolean'
      ? z.boolean()
      : column.dataType === 'number'
        ? z.number().int()
        : column.enumValues?.length
          ? z.enum(column.enumValues as [string, ...string[]])
          : z.string();
  return column.notNull ? base : base.nullable();
}

/** Strict: a field this version doesn't know would be lost on the next edit. Better to stop. */
function recordSchema(table: SQLiteTable) {
  const columns = Object.entries(getTableColumns(table)) as [string, SQLiteColumn][];
  return z
    .strictObject(Object.fromEntries(columns.map(([, c]) => [c.name, columnSchema(c)])))
    .transform(
      (record) => Object.fromEntries(columns.map(([key, c]) => [key, record[c.name]])) as Row,
    );
}

export const recordsSchema = z.object({
  wallets: z.array(recordSchema(wallets)),
  categories: z.array(recordSchema(categories)),
  transactions: z.array(recordSchema(transactions)),
  budgets: z.array(recordSchema(budgets)),
  bills: z.array(recordSchema(bills)),
});

export const pullSchema = recordsSchema.extend({
  cursor: z.number().int().nonnegative(),
  has_more: z.boolean(),
});

export const pushSchema = z.object({ cursor: z.number().int().nonnegative() });

export type Changes = Record<SyncedTable, Row[]>;

export function noChanges(): Changes {
  return { wallets: [], categories: [], transactions: [], budgets: [], bills: [] };
}

export function toWire(name: SyncedTable, row: Row): Record<string, unknown> {
  const columns = Object.entries(getTableColumns(SYNCED[name])) as [string, SQLiteColumn][];
  return Object.fromEntries(columns.map(([key, column]) => [column.name, row[key]]));
}
