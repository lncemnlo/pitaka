/** Runs syncs one at a time and tells the screens how it's going. */
import { useSyncExternalStore } from 'react';

import type { Db } from '@/db/types';
import { ApiError, OfflineError } from '@/features/account/api';
import { authorizedRequest, getAccountState } from '@/features/account/session';

import { syncedAccountId, syncNow, SyncStopped } from './sync-engine';

export type SyncStatus = { running: boolean; error: string | null; offline: boolean };

const IDLE: SyncStatus = { running: false, error: null, offline: false };
let status = IDLE;
let current: Promise<void> | null = null;
let again = false;
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus): void {
  status = next;
  listeners.forEach((listener) => listener());
}

export function getSyncStatus(): SyncStatus {
  return status;
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSyncStatus,
    getSyncStatus,
  );
}

/** This phone's data came from another account, so ask before copying it into this one. */
export function belongsToAnotherAccount(db: Db, accountId: string): boolean {
  const owner = syncedAccountId(db);
  return owner !== undefined && owner !== accountId;
}

/**
 * Sync now, or once more right after the sync that is already running. Never throws: the result
 * is in the status. Does nothing while signed out.
 */
export function requestSync(db: Db, isStopped: () => boolean = () => false): Promise<void> {
  if (current) {
    again = true;
    return current;
  }
  current = run(db, isStopped).finally(() => {
    current = null;
  });
  return current;
}

async function run(db: Db, isStopped: () => boolean): Promise<void> {
  do {
    again = false;
    const state = getAccountState();
    if (isStopped() || state.status !== 'signed-in') {
      break;
    }
    const { userId } = state.account;
    if (belongsToAnotherAccount(db, userId)) {
      break;
    }
    const stopped = () => {
      const now = getAccountState();
      return isStopped() || now.status !== 'signed-in' || now.account.userId !== userId;
    };
    setStatus({ ...status, running: true });
    try {
      await syncNow(db, userId, authorizedRequest, stopped);
      setStatus(IDLE);
    } catch (error) {
      if (stopped() || error instanceof SyncStopped) {
        setStatus(IDLE);
      } else {
        setStatus({
          running: false,
          error:
            error instanceof ApiError || error instanceof OfflineError
              ? error.message
              : 'Something went wrong while syncing.',
          offline:
            error instanceof OfflineError ||
            (error instanceof ApiError && (error.status >= 500 || error.status === 429)),
        });
      }
    }
  } while (again);
}
