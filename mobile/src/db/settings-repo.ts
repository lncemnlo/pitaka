import { eq } from 'drizzle-orm';

import { emitChange } from './changes';
import { settings } from './schema';
import type { Db } from './types';

export const SETTING_KEYS = {
  seedVersion: 'seed_version',
  hideAmounts: 'hide_amounts',
} as const;

export function getSetting(db: Db, key: string): string | undefined {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value;
}

export function setSetting(db: Db, key: string, value: string): void {
  db.insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();
  emitChange('settings');
}
