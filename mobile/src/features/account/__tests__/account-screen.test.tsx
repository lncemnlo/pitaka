import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AccountScreen from '@/app/account';
import { ToastProvider } from '@/components/toast';
import { useDbKind } from '@/db/database-provider';
import { getSetting, setSetting, SETTING_KEYS } from '@/db/settings-repo';
import { requestSync } from '@/features/sync/sync-runner';
import { createTestDb, type TestDb } from '@/test-utils/test-db';
import { ThemeProvider } from '@/theme/theme-context';

import { ApiError } from '../api';
import {
  createAccount,
  deleteAccount,
  signIn,
  signOut,
  useAccount,
  type AccountState,
} from '../session';

let mockDb: TestDb;
jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('@/db/client', () => ({ getDb: () => mockDb.db }));
jest.mock('@/db/database-provider', () => ({ useDbKind: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));
jest.mock('expo-secure-store', () => ({}));
jest.mock('../session', () => ({
  useAccount: jest.fn(),
  getAccountState: jest.fn(),
  signIn: jest.fn(async () => undefined),
  createAccount: jest.fn(async () => undefined),
  signOut: jest.fn(async () => undefined),
  deleteAccount: jest.fn(async () => undefined),
}));
jest.mock('@/features/sync/sync-runner', () => ({
  ...jest.requireActual('@/features/sync/sync-runner'),
  requestSync: jest.fn(async () => undefined),
}));

const SIGNED_IN: AccountState = {
  status: 'signed-in',
  account: { userId: 'ana', email: 'ana@example.com' },
};

async function show(state: AccountState, kind: 'real' | 'demo' = 'real') {
  jest.mocked(useAccount).mockReturnValue(state);
  jest.mocked(useDbKind).mockReturnValue(kind);
  await render(
    <ThemeProvider>
      <ToastProvider>
        <AccountScreen />
      </ToastProvider>
    </ThemeProvider>,
  );
}

const button = (name: string) => screen.getAllByRole('button', { name }).at(-1)!;

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb = await createTestDb();
});

afterEach(() => mockDb.close());

describe('account screen, signed out', () => {
  const OUT: AccountState = { status: 'signed-out', expired: false };

  it('asks for both fields before calling the server', async () => {
    await show(OUT);
    await fireEvent.press(button('Sign in'));
    expect(screen.getByText('Enter your email')).toBeTruthy();
    expect(screen.getByText('Enter your password')).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('hides the password and shows why signing in failed', async () => {
    jest.mocked(signIn).mockRejectedValueOnce(new ApiError(401, 'Wrong email or password.'));
    await show(OUT);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Email'), ' ana@example.com ');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'a password');
    await fireEvent.press(button('Sign in'));
    expect(signIn).toHaveBeenCalledWith('ana@example.com', 'a password');
    await waitFor(() => expect(screen.getByText('Wrong email or password.')).toBeTruthy());
  });

  it('creates an account and shows the server’s message under its field', async () => {
    const message = 'Use at least 10 characters for your password.';
    jest
      .mocked(createAccount)
      .mockRejectedValueOnce(new ApiError(422, message, { password: message }));
    await show(OUT);
    await fireEvent.press(screen.getByText('Create account'));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'ana@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'short');
    await fireEvent.press(button('Create account'));
    await waitFor(() => expect(screen.getAllByText(message)).toHaveLength(1));
    expect(signIn).not.toHaveBeenCalled();
  });

  it('says when the sign-in expired', async () => {
    await show({ status: 'signed-out', expired: true });
    expect(screen.getByText(/Your sign-in has expired/)).toBeTruthy();
  });
});

describe('account screen, signed in', () => {
  it('shows the account and syncs on request', async () => {
    await show(SIGNED_IN);
    expect(screen.getByText('ana@example.com')).toBeTruthy();
    expect(screen.getByText('Not synced yet.')).toBeTruthy();
    await fireEvent.press(button('Sync now'));
    expect(requestSync).toHaveBeenCalledTimes(1);
  });

  it('asks before signing out', async () => {
    await show(SIGNED_IN);
    await fireEvent.press(button('Sign out'));
    expect(signOut).not.toHaveBeenCalled();
    expect(screen.getByText(/Your data stays on this phone/)).toBeTruthy();
    await fireEvent.press(button('Sign out'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('does not copy another account’s data without asking', async () => {
    setSetting(mockDb.db, SETTING_KEYS.syncAccountId, 'ben');
    await show(SIGNED_IN);
    expect(screen.getByText(/synced with a different account/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
    await fireEvent.press(button('Add this phone’s data'));
    expect(requestSync).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeTruthy();
  });

  it('deletes the account only with the right password', async () => {
    const wrong = 'Wrong password. Nothing was deleted.';
    jest.mocked(deleteAccount).mockRejectedValueOnce(new ApiError(403, wrong));
    setSetting(mockDb.db, SETTING_KEYS.syncAccountId, 'ana');
    await show(SIGNED_IN);
    await fireEvent.press(button('Delete account'));
    expect(screen.getByText(/can’t be undone/)).toBeTruthy();
    await fireEvent.press(button('Delete account for good'));
    expect(screen.getByText('Enter your password')).toBeTruthy();
    expect(deleteAccount).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Password'), 'a guess');
    await fireEvent.press(button('Delete account for good'));
    await waitFor(() => expect(screen.getByText(wrong)).toBeTruthy());
    expect(getSetting(mockDb.db, SETTING_KEYS.syncAccountId)).toBe('ana');

    await fireEvent.changeText(screen.getByLabelText('Password'), 'the password');
    await fireEvent.press(button('Delete account for good'));
    expect(deleteAccount).toHaveBeenLastCalledWith('the password');
    await waitFor(() => expect(screen.getByText(/^Account deleted/)).toBeTruthy());
    // A new account can now take this phone's data without a question about the old one.
    expect(getSetting(mockDb.db, SETTING_KEYS.syncAccountId)).toBeFalsy();
  });

  it('lets you change your mind about deleting', async () => {
    await show(SIGNED_IN);
    await fireEvent.press(button('Delete account'));
    await fireEvent.press(button('Keep my account'));
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('keeps accounts away from the sample data', async () => {
    await show(SIGNED_IN, 'demo');
    expect(screen.getByText(/sample data is never synced/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
