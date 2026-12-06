/**
 * Demo mode (FR-14): sample data in a separate database file. The real file is closed, not
 * written, while demo mode is on, and exiting deletes the demo file and reopens the real one.
 */
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import Storage from 'expo-sqlite/kv-store';

import migrations from '../../../drizzle/migrations';

import { closeAppDatabase, deleteDemoDatabase, openAppDatabase } from '@/db/client';
import { monthOf } from '@/lib/dates';
import { now } from '@/lib/ids';

import { seedSampleMonth } from './sample-data';

const DEMO_FLAG_KEY = 'demo_mode';

/**
 * The flag lives in expo-sqlite's key-value store, which is its own file: not in the real
 * database (so that file stays untouched) and not in the demo one (which gets deleted).
 */
export function getDemoFlag(): boolean {
  return Storage.getItemSync(DEMO_FLAG_KEY) === '1';
}

/**
 * The same flag, read without blocking. Use this for the first read at startup: on web the
 * synchronous call throws until SQLite's worker has loaded, and this one waits for it.
 */
export async function getDemoFlagAsync(): Promise<boolean> {
  return (await Storage.getItem(DEMO_FLAG_KEY)) === '1';
}

export function setDemoFlag(on: boolean): void {
  if (on) {
    Storage.setItemSync(DEMO_FLAG_KEY, '1');
  } else {
    Storage.removeItemSync(DEMO_FLAG_KEY);
  }
}

/**
 * Delete the demo file, treating "not found" as success (expo-sqlite throws it on Android when
 * the file doesn't exist yet). Any other error, e.g. the file is still open, is rethrown.
 */
async function removeDemoFile(): Promise<void> {
  try {
    await deleteDemoDatabase();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/not found/i.test(message)) {
      throw error;
    }
  }
}

/**
 * Switch to a fresh demo database filled with a sample month. The flag is set last, so a crash
 * part-way leaves it off and the next launch opens the real database. If seeding fails, the demo
 * file is removed, the real database is reopened and the error is rethrown.
 * Callers should remount <DatabaseProvider> afterwards.
 */
export async function enterDemoMode(): Promise<void> {
  await closeAppDatabase();
  try {
    await removeDemoFile();
    const { db, expoDb } = await openAppDatabase('demo');
    await migrate(expoDb, migrations);
    const at = now();
    seedSampleMonth(db, monthOf(at), at); // also runs seedDefaults
    setDemoFlag(true);
  } catch (error) {
    setDemoFlag(false);
    await closeAppDatabase();
    await deleteDemoDatabase().catch(() => undefined);
    await openAppDatabase('real');
    throw error;
  }
}

/** Leave demo mode: forget the flag, drop the demo file and go back to the real database. */
export async function exitDemoMode(): Promise<void> {
  setDemoFlag(false);
  await closeAppDatabase();
  await removeDemoFile();
  await openAppDatabase('real');
}
