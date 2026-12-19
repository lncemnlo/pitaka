/** Putting the server's records into the phone's database. See docs/SPEC.md FR-16. */
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';

import {
  bills,
  budgets,
  categories,
  syncedRows,
  transactions,
  wallets,
  type Budget,
  type Category,
} from '@/db/schema';
import type { Db } from '@/db/types';
import { now } from '@/lib/ids';

import { SYNCED, SYNCED_NAMES, type Changes, type Row, type SyncedTable } from './wire';

export function markSynced(db: Db, tableName: SyncedTable, id: string, updatedAt: number): void {
  db.insert(syncedRows)
    .values({ tableName, id, updatedAt })
    .onConflictDoUpdate({ target: [syncedRows.tableName, syncedRows.id], set: { updatedAt } })
    .run();
}

function syncedAt(db: Db, tableName: SyncedTable, id: string): number | undefined {
  return db
    .select({ at: syncedRows.updatedAt })
    .from(syncedRows)
    .where(and(eq(syncedRows.tableName, tableName), eq(syncedRows.id, id)))
    .get()?.at;
}

function findRow(db: Db, name: SyncedTable, id: string): Row | undefined {
  const table = SYNCED[name];
  return db.select().from(table).where(eq(table.id, id)).get() as Row | undefined;
}

/** Remove a record: without a trace if the server never had it, otherwise as a normal delete. */
function drop(db: Db, name: SyncedTable, id: string): void {
  const table = SYNCED[name];
  if (syncedAt(db, name, id) === undefined) {
    db.delete(table).where(eq(table.id, id)).run();
  } else {
    db.update(table).set({ deletedAt: now(), updatedAt: now() }).where(eq(table.id, id)).run();
  }
}

/**
 * Save records from the server. Call inside a transaction. Where a record was edited on both
 * sides, the later edit wins; if that is the phone's, it stays marked as still to send.
 */
export function applyChanges(db: Db, changes: Changes): void {
  // Decide every winner before writing: merging a category below also touches its transactions,
  // which must not look like an edit someone made.
  const winners = SYNCED_NAMES.map((name) => {
    const accepted = changes[name].filter((record) => {
      const local = findRow(db, name, record.id);
      const edited = local && syncedAt(db, name, record.id) !== local.updatedAt;
      markSynced(db, name, record.id, record.updatedAt);
      return !(edited && local.updatedAt > record.updatedAt);
    });
    return { name, accepted };
  });
  for (const { name, accepted } of winners) {
    const table = SYNCED[name];
    // Names and budgets must be unique among records that aren't deleted. Two records can swap
    // names, so step every record aside before writing the first one.
    for (const { id } of accepted) {
      db.update(table).set({ deletedAt: 1 }).where(eq(table.id, id)).run();
    }
    for (const record of accepted) {
      if (record.deletedAt === null) {
        makeRoom(db, name, record);
      }
      const values = record as never;
      db.insert(table).values(values).onConflictDoUpdate({ target: table.id, set: values }).run();
    }
  }
  repairReferences(db);
}

/** Merge what this phone has under another id but is the same thing as the incoming record. */
function makeRoom(db: Db, name: SyncedTable, record: Row): void {
  if (name === 'categories') {
    mergeCategory(db, record as unknown as Category);
  } else if (name === 'budgets') {
    mergeBudget(db, record as unknown as Budget);
  } else if (name === 'wallets') {
    dropUnusedStarterWallet(db, record);
  }
}

function mergeCategory(db: Db, incoming: Category): void {
  const same = db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.kind, incoming.kind),
        sql`lower(${categories.name}) = lower(${incoming.name})`,
        isNull(categories.deletedAt),
        ne(categories.id, incoming.id),
      ),
    )
    .get();
  if (!same) {
    return;
  }
  // The incoming one takes over the phone's transactions, bills and budget, so it has to exist
  // first. Saved as deleted for now: the name is still taken.
  const placeholder = { ...incoming, deletedAt: 1 };
  db.insert(categories).values(placeholder).onConflictDoNothing().run();
  repointCategory(db, same.id, incoming.id);
  drop(db, 'categories', same.id);
}

function repointCategory(db: Db, from: string, to: string): void {
  const moved = { categoryId: to, updatedAt: now() };
  db.update(transactions).set(moved).where(eq(transactions.categoryId, from)).run();
  db.update(bills).set(moved).where(eq(bills.categoryId, from)).run();
  const active = and(eq(budgets.categoryId, to), isNull(budgets.deletedAt));
  if (db.select().from(budgets).where(active).get()) {
    db.update(budgets)
      .set({ ...moved, deletedAt: now() })
      .where(eq(budgets.categoryId, from))
      .run();
  } else {
    db.update(budgets).set(moved).where(eq(budgets.categoryId, from)).run();
  }
}

/** One budget per category: the incoming record stays, with whichever amount was set later. */
function mergeBudget(db: Db, incoming: Budget): void {
  const same = db
    .select()
    .from(budgets)
    .where(
      and(
        eq(budgets.categoryId, incoming.categoryId),
        isNull(budgets.deletedAt),
        ne(budgets.id, incoming.id),
      ),
    )
    .get();
  if (same) {
    if (same.updatedAt > incoming.updatedAt) {
      incoming.amountCentavos = same.amountCentavos;
      incoming.updatedAt = same.updatedAt;
    }
    drop(db, 'budgets', same.id);
  }
}

/** Every phone starts with an empty "Cash" wallet. Don't end up with one per phone. */
function dropUnusedStarterWallet(db: Db, incoming: Row): void {
  const unused = db
    .select({ id: wallets.id })
    .from(wallets)
    .where(
      and(
        eq(wallets.name, incoming.name as string),
        eq(wallets.type, incoming.type as 'cash'),
        eq(wallets.openingBalanceCentavos, 0),
        isNull(wallets.deletedAt),
        ne(wallets.id, incoming.id),
        sql`not exists (select 1 from ${transactions} where ${transactions.walletId} = ${wallets.id} or ${transactions.toWalletId} = ${wallets.id})`,
        sql`not exists (select 1 from ${bills} where ${bills.walletId} = ${wallets.id})`,
      ),
    )
    .all();
  for (const { id } of unused) {
    if (syncedAt(db, 'wallets', id) === undefined) {
      drop(db, 'wallets', id);
    }
  }
}

/**
 * One phone can delete a wallet, or merge a category, while another is still adding to it. Money
 * must not disappear from the balances, so whatever is still in use comes back.
 */
function repairReferences(db: Db): void {
  const usedWallets = db
    .selectDistinct({ id: wallets.id })
    .from(wallets)
    .innerJoin(
      transactions,
      or(eq(transactions.walletId, wallets.id), eq(transactions.toWalletId, wallets.id)),
    )
    .where(and(sql`${wallets.deletedAt} is not null`, isNull(transactions.deletedAt)))
    .all();
  for (const { id } of usedWallets) {
    db.update(wallets).set({ deletedAt: null, updatedAt: now() }).where(eq(wallets.id, id)).run();
  }

  const inUse = (table: typeof transactions | typeof budgets | typeof bills) =>
    sql`exists (select 1 from ${table} where ${table.categoryId} = ${categories.id} and ${table.deletedAt} is null)`;
  const usedCategories = db
    .select()
    .from(categories)
    .where(
      and(
        sql`${categories.deletedAt} is not null`,
        or(inUse(transactions), inUse(budgets), inUse(bills)),
      ),
    )
    .all();
  for (const category of usedCategories) {
    const replacement = db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.kind, category.kind),
          sql`lower(${categories.name}) = lower(${category.name})`,
          isNull(categories.deletedAt),
        ),
      )
      .get();
    if (replacement) {
      repointCategory(db, category.id, replacement.id);
    } else {
      db.update(categories)
        .set({ deletedAt: null, updatedAt: now() })
        .where(eq(categories.id, category.id))
        .run();
    }
  }
}
