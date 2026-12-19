import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { emitChange } from '@/db/changes';
import { setSetting, SETTING_KEYS } from '@/db/settings-repo';
import { useDbKind } from '@/db/database-provider';
import { OfflineError } from '@/features/account/api';
import { authorizedRequest, type AccountState } from '@/features/account/session';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import { BackgroundSync, RETRY_DELAY_MS, SYNC_DELAY_MS } from '../background-sync';
import { getSyncStatus, requestSync } from '../sync-runner';
import { syncNow } from '../sync-engine';

let mockDb: TestDb;
let mockAccount: AccountState;
jest.mock('@/db/client', () => ({ getDb: () => mockDb.db }));
jest.mock('@/db/database-provider', () => ({ useDbKind: jest.fn() }));
jest.mock('@/features/account/session', () => ({
  loadAccount: jest.fn(async () => undefined),
  useAccount: jest.fn(() => mockAccount),
  getAccountState: () => mockAccount,
  authorizedRequest: jest.fn(),
}));
jest.mock('../sync-engine', () => ({
  ...jest.requireActual('../sync-engine'),
  syncNow: jest.fn(async () => undefined),
}));

const ANA: AccountState = { status: 'signed-in', account: { userId: 'ana', email: 'a@b.ph' } };
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
let resume: (state: 'active') => void;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockDb = await createTestDb();
  mockAccount = ANA;
  jest.mocked(useDbKind).mockReturnValue('real');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    resume = listener as typeof resume;
    return { remove: jest.fn() } as never;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockDb.close();
});

describe('background sync', () => {
  it('syncs on start, once after a burst of edits, and on return to the app', async () => {
    await render(<BackgroundSync />);
    await wait(0);
    expect(syncNow).toHaveBeenCalledTimes(1);
    expect(syncNow).toHaveBeenCalledWith(mockDb.db, 'ana', authorizedRequest, expect.anything());
    emitChange('transactions');
    emitChange('bills', 'transactions');
    await wait(SYNC_DELAY_MS);
    expect(syncNow).toHaveBeenCalledTimes(2);
    await act(async () => resume('active'));
    expect(syncNow).toHaveBeenCalledTimes(3);
  });

  it('ignores settings, which stay on the phone', async () => {
    await render(<BackgroundSync />);
    emitChange('settings');
    await wait(SYNC_DELAY_MS);
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['in demo mode', () => jest.mocked(useDbKind).mockReturnValue('demo')],
    ['when signed out', () => (mockAccount = { status: 'signed-out', expired: false })],
    ['with another account’s data', () => setSetting(mockDb.db, SETTING_KEYS.syncAccountId, 'ben')],
  ])('does nothing %s', async (_, arrange) => {
    arrange();
    await render(<BackgroundSync />);
    emitChange('transactions');
    await wait(SYNC_DELAY_MS);
    expect(syncNow).not.toHaveBeenCalled();
  });

  it('tries again by itself after being offline', async () => {
    jest.mocked(syncNow).mockRejectedValueOnce(new OfflineError());
    await render(<BackgroundSync />);
    await wait(0);
    expect(getSyncStatus()).toMatchObject({ running: false, offline: true });
    await wait(RETRY_DELAY_MS);
    expect(syncNow).toHaveBeenCalledTimes(2);
    expect(getSyncStatus()).toEqual({ running: false, offline: false, error: null });
  });

  it('runs one sync at a time, and once more if asked meanwhile', async () => {
    let finish = () => {};
    jest.mocked(syncNow).mockImplementationOnce(() => new Promise((done) => (finish = done)));
    const all = [requestSync(mockDb.db), requestSync(mockDb.db), requestSync(mockDb.db)];
    expect(syncNow).toHaveBeenCalledTimes(1);
    finish();
    await Promise.all(all);
    expect(syncNow).toHaveBeenCalledTimes(2);
  });

  it('stops after the app switches away from the database', async () => {
    const view = await render(<BackgroundSync />);
    await wait(0);
    const isStopped = jest.mocked(syncNow).mock.calls[0][3]!;
    expect(isStopped()).toBe(false);
    await view.unmount();
    expect(isStopped()).toBe(true);
    emitChange('transactions');
    await wait(SYNC_DELAY_MS);
    expect(syncNow).toHaveBeenCalledTimes(1);
  });
});
