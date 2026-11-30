import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';

import * as schema from './schema';
import type { Db } from './types';

type AppDatabase = { db: Db; expoDb: ExpoSQLiteDatabase<typeof schema> };

let instance: AppDatabase | null = null;
let opening: Promise<AppDatabase> | null = null;

/**
 * Open the database once. Async because on web SQLite runs in a worker that must finish
 * loading before any query (https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/).
 * After this resolves, the synchronous Drizzle API works on every platform.
 */
export function openAppDatabase(): Promise<AppDatabase> {
  opening ??= (async () => {
    const sqlite = await openDatabaseAsync('pitaka.db');
    // SQLite leaves foreign keys off unless asked, per connection.
    await sqlite.execAsync('PRAGMA foreign_keys = ON;');
    const expoDb = drizzle(sqlite, { schema });
    instance = { db: expoDb as unknown as Db, expoDb };
    return instance;
  })();
  return opening;
}

/** The open database. Only call after <DatabaseProvider> has rendered its children. */
export function getDb(): Db {
  if (!instance) {
    throw new Error('Database is not open yet');
  }
  return instance.db;
}
