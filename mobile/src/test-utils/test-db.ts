/**
 * In-memory SQLite database for tests, built from the real migration files,
 * so tests exercise the same schema and constraints the app ships with.
 */
import { drizzle } from 'drizzle-orm/sql-js';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs, { type Database } from 'sql.js';

import * as schema from '@/db/schema';
import type { Db } from '@/db/types';

const MIGRATIONS_DIR = join(__dirname, '..', '..', 'drizzle');

export type TestDb = { db: Db; raw: Database; close: () => void };

export async function createTestDb(): Promise<TestDb> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();
  raw.run('PRAGMA foreign_keys = ON;');

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const statements = readFileSync(join(MIGRATIONS_DIR, file), 'utf8').split(
      '--> statement-breakpoint',
    );
    for (const statement of statements) {
      if (statement.trim()) {
        raw.run(statement);
      }
    }
  }

  const db = drizzle(raw, { schema }) as unknown as Db;
  return { db, raw, close: () => raw.close() };
}
