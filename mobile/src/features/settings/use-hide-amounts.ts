import { useCallback } from 'react';

import { getDb } from '@/db/client';
import { getSetting, setSetting, SETTING_KEYS } from '@/db/settings-repo';
import { useDbQuery } from '@/db/use-db-query';

/** Whether amounts are hidden (the eye button). Saved so it survives restarts. */
export function useHideAmounts(): [boolean, () => void] {
  const hidden = useDbQuery((d) => getSetting(d, SETTING_KEYS.hideAmounts) === '1', ['settings']);
  const toggle = useCallback(() => {
    setSetting(getDb(), SETTING_KEYS.hideAmounts, hidden ? '0' : '1');
  }, [hidden]);
  return [hidden, toggle];
}
