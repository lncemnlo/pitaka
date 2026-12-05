/**
 * The app lock switch (FR-13). It lives in expo-sqlite's key-value store, not in a database, so
 * it holds whether the real or the demo database is open (same approach as the demo flag).
 */
import Storage from 'expo-sqlite/kv-store';

const APP_LOCK_KEY = 'app_lock';

export function getAppLockEnabled(): boolean {
  return Storage.getItemSync(APP_LOCK_KEY) === '1';
}

export function setAppLockEnabled(on: boolean): void {
  if (on) {
    Storage.setItemSync(APP_LOCK_KEY, '1');
  } else {
    Storage.removeItemSync(APP_LOCK_KEY);
  }
}
