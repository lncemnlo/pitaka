/**
 * A backup is one JSON file with every record on the phone, including deleted ones, so that a
 * phone which syncs after a restore still knows about the deletes. Restoring replaces everything.
 */
import { count, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import { transactions } from '@/db/schema';
import type { Db } from '@/db/types';
import { forgetServer } from '@/features/sync/sync-engine';
import {
  recordsSchema,
  SYNCED,
  SYNCED_NAMES,
  toWire,
  type Changes,
  type Row,
} from '@/features/sync/wire';
import { dayKey } from '@/lib/dates';

/** Raise this whenever a synced table's columns change, and teach readBackup the older ones. */
export const BACKUP_VERSION = 1;

const headerSchema = z.object({
  app: z.literal('pitaka'),
  version: z.number().int().positive(),
  created_at: z.number().int().positive(),
});

export type Backup = { createdAt: number; records: Changes };

/** Something is wrong with the file. The message is written for the user. */
export class BackupError extends Error {}

const DAMAGED = 'This backup is damaged, so it was not restored. Nothing on this phone changed.';

export function backupFileName(at: number): string {
  return `pitaka-backup-${dayKey(at)}.json`;
}

export function createBackup(db: Db, at: number): string {
  const records = SYNCED_NAMES.map((name) => {
    const rows = db.select().from(SYNCED[name]).all() as Row[];
    return [name, rows.map((row) => toWire(name, row))];
  });
  return JSON.stringify({
    app: 'pitaka',
    version: BACKUP_VERSION,
    created_at: at,
    ...Object.fromEntries(records),
  });
}

export function readBackup(text: string): Backup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not a Pitaka backup.');
  }
  const header = headerSchema.safeParse(json);
  if (!header.success) {
    throw new BackupError('This file is not a Pitaka backup.');
  }
  if (header.data.version > BACKUP_VERSION) {
    throw new BackupError('This backup is from a newer Pitaka. Update the app to restore it.');
  }
  const records = recordsSchema.safeParse(json);
  // Pitaka always has at least one wallet, and can't add a transaction without one.
  if (!records.success || !records.data.wallets.some((w) => w.deletedAt === null && !w.archived)) {
    throw new BackupError(DAMAGED);
  }
  return { createdAt: header.data.created_at, records: records.data };
}

export function countTransactions(db: Db): number {
  const row = db
    .select({ n: count() })
    .from(transactions)
    .where(isNull(transactions.deletedAt))
    .get();
  return row?.n ?? 0;
}

export function transactionsIn(backup: Backup): number {
  return backup.records.transactions.filter((row) => row.deletedAt === null).length;
}

/**
 * Replace everything on this phone with the backup, or change nothing if any record is refused.
 * Don't call this while a sync is running: its answer would be saved on top of the restored data.
 */
export function restoreBackup(db: Db, backup: Backup): void {
  try {
    db.transaction((tx) => {
      // The reverse order: a record is always deleted before the wallet or category it uses.
      for (const name of [...SYNCED_NAMES].reverse()) {
        tx.delete(SYNCED[name]).run();
      }
      for (const name of SYNCED_NAMES) {
        for (const row of backup.records[name]) {
          tx.insert(SYNCED[name])
            .values(row as never)
            .run();
        }
      }
      // The next sync compares everything again, so later changes in the account aren't undone.
      forgetServer(tx as unknown as Db);
    });
  } catch {
    // The database's own rules refused a record, e.g. one that uses a wallet that isn't there.
    throw new BackupError(DAMAGED);
  }
  emitChange(...SYNCED_NAMES);
}
