/**
 * @jest-environment node
 *
 * The scheduling logic with expo-notifications mocked. Whether a reminder actually shows on a
 * phone at 9 AM can only be checked on a device.
 */
import * as Notifications from 'expo-notifications';

import type { Bill } from '@/db/schema';
import type { Db } from '@/db/types';

import {
  applyBillReminders,
  askReminderPermission,
  BILL_CHANNEL_ID,
  getReminderPermission,
  syncBillReminders,
} from '../reminder-scheduler';

const mockPlatform = { OS: 'android' };
// A getter: the factory runs before `mockPlatform` is initialised.
jest.mock('react-native', () => ({
  get Platform() {
    return mockPlatform;
  },
}));

const mockBills: Bill[] = [];
jest.mock('../bill-repo', () => ({
  listBills: () => mockBills,
  isPaidFor: (bill: Bill, m: { year: number; month: number }) =>
    bill.lastPaidMonth === `${m.year}-${String(m.month + 1).padStart(2, '0')}`,
}));
jest.mock('@/features/wallets/wallet-repo', () => ({
  listWalletBalances: () => [{ id: 'w1', name: 'GCash' }],
}));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mocked = jest.mocked(Notifications);
const db = {} as Db;
// Thursday 10 December 2026, 8:00 local time.
const NOW = new Date(2026, 11, 10, 8).getTime();

function bill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: 'b1',
    name: 'Electricity',
    amountCentavos: 250000,
    walletId: 'w1',
    categoryId: 'c1',
    dueDay: 15,
    remindDaysBefore: 2,
    lastPaidMonth: null,
    active: true,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

function permission(granted: boolean, canAskAgain = true) {
  return { granted, canAskAgain, status: granted ? 'granted' : 'denied', expires: 'never' };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPlatform.OS = 'android';
  mockBills.length = 0;
  mocked.getPermissionsAsync.mockResolvedValue(permission(true) as never);
  mocked.getAllScheduledNotificationsAsync.mockResolvedValue([]);
});

describe('permission', () => {
  it('maps the system answer to granted, can ask or blocked', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(true) as never);
    await expect(getReminderPermission()).resolves.toBe('granted');
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false, true) as never);
    await expect(getReminderPermission()).resolves.toBe('can_ask');
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false, false) as never);
    await expect(getReminderPermission()).resolves.toBe('blocked');
  });

  it('counts provisional iOS permission as granted', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({
      ...permission(false),
      ios: { status: 3 },
    } as never);
    await expect(getReminderPermission()).resolves.toBe('granted');
  });

  it('creates the Android channel before asking', async () => {
    const order: string[] = [];
    mocked.setNotificationChannelAsync.mockImplementationOnce(async () => {
      order.push('channel');
      return null;
    });
    mocked.requestPermissionsAsync.mockImplementationOnce(async () => {
      order.push('ask');
      return permission(true) as never;
    });

    await expect(askReminderPermission()).resolves.toBe('granted');
    expect(order).toEqual(['channel', 'ask']);
  });

  it('is unsupported on web and never touches the API', async () => {
    mockPlatform.OS = 'web';
    await expect(getReminderPermission()).resolves.toBe('unsupported');
    await expect(askReminderPermission()).resolves.toBe('unsupported');
    await syncBillReminders(db, 'real', NOW);
    expect(mocked.getPermissionsAsync).not.toHaveBeenCalled();
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('applyBillReminders', () => {
  it('cancels only bill reminders, then schedules the new ones on the bills channel', async () => {
    mocked.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: 'bill:old:2026-11:due_day' },
      { identifier: 'something-else' },
    ] as never);

    await applyBillReminders([
      {
        id: 'bill:b1:2026-12:due_day',
        billId: 'b1',
        fireAt: 123,
        title: 'Electricity is due today',
        body: '₱2,500.00 on Dec 15',
        kind: 'due_day',
      },
    ]);

    expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([
      ['bill:old:2026-11:due_day'],
    ]);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'bill:b1:2026-12:due_day',
      content: {
        title: 'Electricity is due today',
        body: '₱2,500.00 on Dec 15',
        data: { billId: 'b1' },
      },
      trigger: { type: 'date', date: 123, channelId: BILL_CHANNEL_ID },
    });
  });
});

describe('syncBillReminders', () => {
  it('schedules the plan for the real database, naming the wallet', async () => {
    mockBills.push(bill());

    await syncBillReminders(db, 'real', NOW);

    const ids = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r.identifier);
    // This month and next, each with an advance and a due-day reminder.
    expect(ids).toEqual([
      'bill:b1:2026-12:advance',
      'bill:b1:2026-12:due_day',
      'bill:b1:2027-01:advance',
      'bill:b1:2027-01:due_day',
    ]);
    const first = mocked.scheduleNotificationAsync.mock.calls[0][0];
    expect(first.content.title).toBe('Electricity is due in 2 days');
    expect(first.content.body).toBe('₱2,500.00 from GCash on Dec 15');
    expect(new Date((first.trigger as { date: number }).date)).toEqual(new Date(2026, 11, 13, 9));
  });

  it('clears bill reminders in demo mode instead of scheduling sample bills', async () => {
    mockBills.push(bill());
    mocked.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: 'bill:b1:2026-12:due_day' },
    ] as never);

    await syncBillReminders(db, 'demo', NOW);

    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith('bill:b1:2026-12:due_day');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does nothing without permission', async () => {
    mockBills.push(bill());
    mocked.getPermissionsAsync.mockResolvedValue(permission(false) as never);

    await syncBillReminders(db, 'real', NOW);

    expect(mocked.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('runs syncs one after another, so the last plan wins', async () => {
    mockBills.push(bill({ id: 'first' }));
    const one = syncBillReminders(db, 'real', NOW);
    mockBills.length = 0;
    mockBills.push(bill({ id: 'second' }));
    const two = syncBillReminders(db, 'real', NOW);
    await Promise.all([one, two]);

    const ids = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r.identifier);
    expect(ids.slice(0, 4).every((id) => id?.startsWith('bill:first:'))).toBe(true);
    expect(ids.slice(4).every((id) => id?.startsWith('bill:second:'))).toBe(true);
    expect(mocked.getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('keeps going after a failed sync', async () => {
    mockBills.push(bill());
    mocked.getAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('boom'));
    await expect(syncBillReminders(db, 'real', NOW)).rejects.toThrow('boom');

    await syncBillReminders(db, 'real', NOW);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(4);
  });
});
