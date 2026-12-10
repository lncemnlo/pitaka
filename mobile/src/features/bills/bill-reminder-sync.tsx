import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { subscribeToChanges } from '@/db/changes';
import { getDb } from '@/db/client';
import { useDbKind } from '@/db/database-provider';

import { remindersSupported, syncBillReminders } from './reminder-scheduler';

/** Wait for a burst of edits (e.g. mark as paid writes two tables) to settle before rescheduling. */
export const SYNC_DELAY_MS = 500;

/**
 * Keeps the phone's bill reminders in step with the database: on start, after bill or wallet
 * changes, and whenever the app comes back to the front (so the look-ahead window moves on).
 * Renders nothing. Must sit inside <DatabaseProvider>.
 */
export function BillReminderSync() {
  const kind = useDbKind();

  useEffect(() => {
    if (!remindersSupported()) {
      return;
    }
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    // Tapping a reminder opens the bills list.
    const tapped = Notifications.addNotificationResponseReceivedListener(() => {
      router.push('/bills');
    });
    return () => tapped.remove();
  }, []);

  useEffect(() => {
    if (!remindersSupported()) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      // A failed sync leaves the old reminders in place; the next change or resume retries.
      syncBillReminders(getDb(), kind).catch(() => undefined);
    };
    sync();
    const unsubscribe = subscribeToChanges((tables) => {
      if (tables.includes('bills') || tables.includes('wallets')) {
        clearTimeout(timer);
        timer = setTimeout(sync, SYNC_DELAY_MS);
      }
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        sync();
      }
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
      appState.remove();
    };
  }, [kind]);

  return null;
}
