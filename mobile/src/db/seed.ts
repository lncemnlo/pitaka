import { DEFAULT_CATEGORIES } from '@/features/categories/category-options';
import { createCategory } from '@/features/categories/category-repo';
import { createWallet } from '@/features/wallets/wallet-repo';

import { getSetting, setSetting, SETTING_KEYS } from './settings-repo';
import type { Db } from './types';

const SEED_VERSION = '1';

/**
 * First-run data: the default categories and a "Cash" wallet. Runs once; a stored
 * seed version stops it from re-adding anything the user later deleted.
 */
export function seedDefaults(db: Db): void {
  if (getSetting(db, SETTING_KEYS.seedVersion) === SEED_VERSION) {
    return;
  }
  db.transaction((tx) => {
    for (const category of DEFAULT_CATEGORIES) {
      createCategory(tx as unknown as Db, category, { isDefault: true });
    }
    createWallet(tx as unknown as Db, {
      name: 'Cash',
      type: 'cash',
      color: 'graphite',
      icon: 'cash-outline',
      openingBalanceCentavos: 0,
    });
    setSetting(tx as unknown as Db, SETTING_KEYS.seedVersion, SEED_VERSION);
  });
}
