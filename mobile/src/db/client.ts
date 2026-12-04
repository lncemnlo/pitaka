import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import * as schema from './schema';
import type { Db } from './types';

type AppDatabase = {
  db: Db;
  expoDb: ExpoSQLiteDatabase<typeof schema>;
  sqlite: SQLiteDatabase;
};

/** 'demo' is the throwaway sample-data file; the real file is never touched while it is open. */
export type DbKind = 'real' | 'demo';

const FILES: Record<DbKind, string> = { real: 'pitaka.db', demo: 'pitaka-demo.db' };

let instance: AppDatabase | null = null;
let opening: Promise<AppDatabase> | null = null;
let currentKind: DbKind = 'real';

/**
 * Open the database once. Async because on web SQLite runs in a worker that must finish
 * loading before any query (https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/).
 * After this resolves, the synchronous Drizzle API works on every platform.
 * Call closeAppDatabase() before opening the other kind.
 */
export function openAppDatabase(kind: DbKind = 'real'): Promise<AppDatabase> {
  if (opening && currentKind !== kind) {
    throw new Error(`The ${currentKind} database is open; close it before opening ${kind}`);
  }
  currentKind = kind;
  opening ??= (async () => {
    const sqlite = await openDatabaseAsync(FILES[kind]);
    // SQLite leaves foreign keys off unless asked, per connection.
    await sqlite.execAsync('PRAGMA foreign_keys = ON;');
    const expoDb = drizzle(sqlite, { schema });
    instance = { db: expoDb as unknown as Db, expoDb, sqlite };
    return instance;
  })();
  return opening;
}

/** Close the open connection (waiting for a pending open first). A no-op when nothing is open. */
export async function closeAppDatabase(): Promise<void> {
  const pending = opening;
  if (!pending) {
    return;
  }
  try {
    const opened = await pending;
    await opened.sqlite.closeAsync();
  } catch {
    // The open failed, so there is no connection to close.
  } finally {
    instance = null;
    opening = null;
  }
}

/** Delete the demo file. Close the demo database first. */
export function deleteDemoDatabase(): Promise<void> {
  return deleteDatabaseAsync(FILES.demo);
}

/** Which database is open (or about to be). */
export function getDbKind(): DbKind {
  return currentKind;
}

/** The open database. Only call after <DatabaseProvider> has rendered its children. */
export function getDb(): Db {
  if (!instance) {
    throw new Error('Database is not open yet');
  }
  return instance.db;
}
