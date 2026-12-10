import { act, render } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import { emitChange } from '@/db/changes';

import { BillReminderSync, SYNC_DELAY_MS } from '../bill-reminder-sync';
import { syncBillReminders } from '../reminder-scheduler';

const mockDb = { id: 'db' };
const mockKind = { current: 'real' };
const mockPush = jest.fn();

jest.mock('../reminder-scheduler', () => ({
  remindersSupported: () => true,
  syncBillReminders: jest.fn(async () => undefined),
}));
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/db/database-provider', () => ({ useDbKind: () => mockKind.current }));
jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

const sync = jest.mocked(syncBillReminders);
let appStateListener: ((state: string) => void) | undefined;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockKind.current = 'real';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: string) => void;
    return { remove: jest.fn() } as never;
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('BillReminderSync', () => {
  it('syncs on start, shows reminders in the foreground, and opens Bills on tap', async () => {
    await render(<BillReminderSync />);

    expect(sync).toHaveBeenCalledWith(mockDb, 'real');
    expect(Notifications.setNotificationHandler).toHaveBeenCalled();

    const onTap = jest.mocked(Notifications.addNotificationResponseReceivedListener).mock
      .calls[0][0];
    onTap({} as never);
    expect(mockPush).toHaveBeenCalledWith('/bills');
  });

  it('resyncs once after a burst of bill or wallet changes, not for other tables', async () => {
    await render(<BillReminderSync />);
    sync.mockClear();

    await act(async () => {
      emitChange('transactions');
      emitChange('bills', 'transactions');
      emitChange('wallets');
    });
    expect(sync).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(SYNC_DELAY_MS);
    });

    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('resyncs when the app comes back to the front', async () => {
    await render(<BillReminderSync />);
    sync.mockClear();

    await act(async () => appStateListener?.('background'));
    expect(sync).not.toHaveBeenCalled();
    await act(async () => appStateListener?.('active'));
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('passes the open database kind, so demo mode clears reminders', async () => {
    mockKind.current = 'demo';
    await render(<BillReminderSync />);
    expect(sync).toHaveBeenCalledWith(mockDb, 'demo');
  });
});
