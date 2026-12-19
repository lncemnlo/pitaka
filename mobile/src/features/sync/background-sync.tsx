import { useEffect } from 'react';
import { AppState } from 'react-native';

import { subscribeToChanges } from '@/db/changes';
import { getDb } from '@/db/client';
import { useDbKind } from '@/db/database-provider';
import { apiUrl } from '@/features/account/api';
import { loadAccount, useAccount } from '@/features/account/session';

import { getSyncStatus, requestSync } from './sync-runner';

/** Wait for a burst of edits to settle before sending them. */
export const SYNC_DELAY_MS = 3_000;
/** How long to wait after a sync that couldn't reach the server. */
export const RETRY_DELAY_MS = 60_000;

/**
 * Keeps the phone in step with the account while signed in: on start, a moment after each change,
 * when the app comes back to the front, and again later if there was no connection.
 * Never touches the sample data. Renders nothing. Must sit inside <DatabaseProvider>.
 */
export function BackgroundSync() {
  const kind = useDbKind();
  const account = useAccount();
  const userId = account.status === 'signed-in' ? account.account.userId : null;

  useEffect(() => {
    if (apiUrl()) {
      void loadAccount();
    }
  }, []);

  useEffect(() => {
    if (kind !== 'real' || !userId) {
      return;
    }
    const db = getDb();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (delay: number) => {
      clearTimeout(timer);
      timer = setTimeout(sync, delay);
    };
    const sync = async () => {
      clearTimeout(timer);
      await requestSync(db, () => stopped);
      if (!stopped && getSyncStatus().offline) {
        later(RETRY_DELAY_MS);
      }
    };
    void sync();
    const unsubscribe = subscribeToChanges((tables) => {
      // A sync announces what it saved, so this also runs once more after one that found news.
      if (tables.some((table) => table !== 'settings')) {
        later(SYNC_DELAY_MS);
      }
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void sync();
      }
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
      appState.remove();
    };
  }, [kind, userId]);

  return null;
}
