import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { ThemeProvider } from '@/theme/theme-context';

import { ReminderPermissionCard } from '../reminder-permission-card';
import {
  askReminderPermission,
  getReminderPermission,
  syncBillReminders,
} from '../reminder-scheduler';

const mockToast = jest.fn();
const mockDb = { id: 'db' };

jest.mock('../reminder-scheduler', () => ({
  getReminderPermission: jest.fn(),
  askReminderPermission: jest.fn(),
  syncBillReminders: jest.fn(async () => undefined),
}));
jest.mock('@/components/toast', () => ({ useToast: () => mockToast }));
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/db/database-provider', () => ({ useDbKind: () => 'real' }));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: jest.fn(), getItem: async () => null },
}));

const getPermission = jest.mocked(getReminderPermission);
const ask = jest.mocked(askReminderPermission);
const sync = jest.mocked(syncBillReminders);

async function renderCard() {
  await render(
    <ThemeProvider>
      <ReminderPermissionCard />
    </ThemeProvider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ReminderPermissionCard', () => {
  it('stays hidden when reminders are allowed or not supported (web)', async () => {
    getPermission.mockResolvedValue('granted');
    await renderCard();
    expect(screen.queryByText('Bill reminders')).toBeNull();

    getPermission.mockResolvedValue('unsupported');
    await renderCard();
    expect(screen.queryByText('Bill reminders')).toBeNull();
  });

  it('does not ask on its own; asks on tap, then schedules and confirms', async () => {
    getPermission.mockResolvedValue('can_ask');
    ask.mockResolvedValue('granted');
    await renderCard();

    expect(ask).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: /Turn on reminders/ }));

    expect(ask).toHaveBeenCalledTimes(1);
    expect(sync).toHaveBeenCalledWith(mockDb, 'real');
    expect(mockToast).toHaveBeenCalledWith({ message: 'Bill reminders are on' });
    expect(screen.queryByText('Bill reminders')).toBeNull();
  });

  it('points to the phone settings when the user said no for good', async () => {
    getPermission.mockResolvedValue('can_ask');
    ask.mockResolvedValue('blocked');
    await renderCard();

    await fireEvent.press(screen.getByRole('button', { name: /Turn on reminders/ }));

    expect(sync).not.toHaveBeenCalled();
    expect(screen.getByText(/Notifications are off for Pitaka/)).toBeTruthy();
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await fireEvent.press(screen.getByRole('button', { name: /Open phone settings/ }));
    expect(openSettings).toHaveBeenCalled();
  });

  it('says so when asking fails', async () => {
    getPermission.mockResolvedValue('can_ask');
    ask.mockRejectedValue(new Error('boom'));
    await renderCard();

    await fireEvent.press(screen.getByRole('button', { name: /Turn on reminders/ }));

    expect(mockToast).toHaveBeenCalledWith({ message: 'Could not turn on reminders. Try again.' });
    expect(screen.getByRole('button', { name: /Turn on reminders/ })).toBeTruthy();
  });
});
