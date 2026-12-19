/**
 * One sync: get what other devices saved, then send what this phone changed (FR-16).
 * Knows nothing about screens or sign-in; `api` makes the signed-in requests.
 */
import { and, eq, isNull, ne, or } from 'drizzle-orm';

import { emitChange } from '@/db/changes';
import { syncedRows } from '@/db/schema';
import { getSetting, setSetting, SETTING_KEYS } from '@/db/settings-repo';
import type { Db } from '@/db/types';
import { ApiError } from '@/features/account/api';

import { applyChanges, markSynced } from './apply';
import {
  noChanges,
  pullSchema,
  pushSchema,
  SYNCED,
  SYNCED_NAMES,
  toWire,
  type Changes,
  type Row,
  type SyncedTable,
} from './wire';

/** The most records the server takes in one push. */
export const PUSH_SIZE = 500;
/** Other devices can push in between; this many rounds means something is wrong. */
const MAX_ROUNDS = 5;

export type SyncApi = (
  path: string,
  options?: { method?: 'GET' | 'POST'; body?: unknown },
) => Promise<unknown>;

/** The sync was stopped: signed out, or the database was closed. Not worth showing. */
export class SyncStopped extends Error {}

/** Records that differ from what the server has. */
export function unsentRows(db: Db): { name: SyncedTable; row: Row }[] {
  return SYNCED_NAMES.flatMap((name) => {
    const table = SYNCED[name];
    const rows = db
      .select({ row: table })
      .from(table)
      .leftJoin(syncedRows, and(eq(syncedRows.tableName, name), eq(syncedRows.id, table.id)))
      .where(or(isNull(syncedRows.id), ne(syncedRows.updatedAt, table.updatedAt)))
      .all() as { row: Row }[];
    return rows.map(({ row }) => ({ name, row }));
  });
}

/** The account this phone's data was last synced with, if any. */
export function syncedAccountId(db: Db): string | undefined {
  return getSetting(db, SETTING_KEYS.syncAccountId) || undefined;
}

/** Make the next sync compare every record again. Call inside a transaction. */
export function forgetServer(db: Db): void {
  db.delete(syncedRows).run();
  setSetting(db, SETTING_KEYS.syncCursor, '0');
}

/** Let the next sync copy this phone's data into whichever account is signed in. */
export function releaseFromAccount(db: Db): void {
  inTransaction(db, (tx) => {
    forgetServer(tx);
    setSetting(tx, SETTING_KEYS.syncAccountId, '');
  });
}

function inTransaction(db: Db, work: (tx: Db) => void): void {
  db.transaction((tx) => work(tx as unknown as Db));
}

export async function syncNow(
  db: Db,
  accountId: string,
  api: SyncApi,
  isStopped: () => boolean = () => false,
): Promise<void> {
  const call: SyncApi = async (path, options) => {
    const answer = await api(path, options);
    if (isStopped()) {
      throw new SyncStopped();
    }
    return answer;
  };

  if (syncedAccountId(db) !== accountId) {
    inTransaction(db, (tx) => {
      forgetServer(tx);
      setSetting(tx, SETTING_KEYS.syncAccountId, accountId);
    });
  }
  for (let round = 0; round < MAX_ROUNDS; round++) {
    await pull(db, call);
    if (await push(db, call)) {
      setSetting(db, SETTING_KEYS.lastSyncedAt, String(Date.now()));
      return;
    }
  }
  throw new ApiError(409, 'Another device keeps changing things. Try again in a moment.');
}

function cursorOf(db: Db): number {
  return Number(getSetting(db, SETTING_KEYS.syncCursor) ?? 0);
}

async function pull(db: Db, api: SyncApi): Promise<void> {
  const changes = noChanges();
  let cursor = cursorOf(db);
  let more = true;
  // Collect every page first: a record can arrive a page before the wallet it uses.
  while (more) {
    let answer: unknown;
    try {
      answer = await api(`/sync/pull?since=${cursor}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && cursor > 0) {
        // The server was restored from an older copy. Compare everything again from the start.
        inTransaction(db, forgetServer);
        return pull(db, api);
      }
      throw error;
    }
    const page = pullSchema.safeParse(answer);
    if (!page.success) {
      throw new ApiError(0, 'This data is from a newer Pitaka. Update the app to sync.');
    }
    for (const name of SYNCED_NAMES) {
      changes[name].push(...page.data[name]);
    }
    cursor = page.data.cursor;
    more = page.data.has_more;
  }
  save(db, latestOnly(changes), cursor);
}

/** A record edited between two pages is on both. Keep the last one. */
function latestOnly(changes: Changes): Changes {
  const result = noChanges();
  for (const name of SYNCED_NAMES) {
    result[name] = [...new Map(changes[name].map((row) => [row.id, row])).values()];
  }
  return result;
}

function save(db: Db, changes: Changes, cursor: number): void {
  if (cursor === cursorOf(db)) {
    return;
  }
  inTransaction(db, (tx) => {
    applyChanges(tx, changes);
    setSetting(tx, SETTING_KEYS.syncCursor, String(cursor));
  });
  if (SYNCED_NAMES.some((name) => changes[name].length > 0)) {
    emitChange(...SYNCED_NAMES);
  }
}

/** Returns false when another device pushed first, so there is something to pull. */
async function push(db: Db, api: SyncApi): Promise<boolean> {
  const unsent = unsentRows(db);
  for (let start = 0; start < unsent.length; start += PUSH_SIZE) {
    const batch = unsent.slice(start, start + PUSH_SIZE);
    const body: Record<string, unknown> = { since: cursorOf(db) };
    for (const name of SYNCED_NAMES) {
      body[name] = batch.filter((item) => item.name === name).map(({ row }) => toWire(name, row));
    }
    let answer: unknown;
    try {
      answer = await api('/sync/push', { method: 'POST', body });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        return false;
      }
      throw error;
    }
    const { cursor } = pushSchema.parse(answer);
    inTransaction(db, (tx) => {
      // As they were when sent: an edit made in the meantime still counts as unsent.
      for (const { name, row } of batch) {
        markSynced(tx, name, row.id, row.updatedAt);
      }
      setSetting(tx, SETTING_KEYS.syncCursor, String(cursor));
    });
  }
  return true;
}
