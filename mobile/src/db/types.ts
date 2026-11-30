import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Any synchronous Drizzle SQLite database with our schema.
 * The app uses expo-sqlite; tests use sql.js. Repositories accept either.
 */
export type Db = BaseSQLiteDatabase<'sync', any, typeof schema>;
