import type { SyncStatus } from './sync-runner';

/** One line for the account screen. `lastSyncedAt` is 0 when this phone has never synced. */
export function syncStatusText(status: SyncStatus, lastSyncedAt: number): string {
  if (status.running) {
    return 'Syncing…';
  }
  if (status.error) {
    return status.offline
      ? `${status.error} Your changes are safe on this phone and will sync later.`
      : status.error;
  }
  if (!lastSyncedAt) {
    return 'Not synced yet.';
  }
  const date = new Date(lastSyncedAt).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return `Last synced ${date}.`;
}
