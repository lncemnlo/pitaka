import { act, fireEvent, render, screen } from '@testing-library/react-native';

import BackupScreen from '@/app/backup';
import { ToastProvider } from '@/components/toast';
import { useDbKind } from '@/db/database-provider';
import { seedDefaults } from '@/db/seed';
import { seedSampleMonth } from '@/features/demo/sample-data';
import { getSyncStatus } from '@/features/sync/sync-runner';
import { monthOf } from '@/lib/dates';
import { shareTextFile } from '@/lib/share-file';
import { createTestDb, type TestDb } from '@/test-utils/test-db';
import { ThemeProvider } from '@/theme/theme-context';

import { countTransactions, createBackup } from '../backup';
import { pickTextFile } from '../pick-file';

let mockDb: TestDb;
const AT = new Date(2026, 11, 12, 9).getTime();

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('@/db/client', () => ({ getDb: () => mockDb.db }));
jest.mock('@/db/database-provider', () => ({ useDbKind: jest.fn() }));
jest.mock('@/lib/share-file', () => ({ shareTextFile: jest.fn() }));
jest.mock('../pick-file', () => ({ pickTextFile: jest.fn() }));
jest.mock('@/features/account/session', () => ({ useAccount: () => ({ status: 'signed-out' }) }));
jest.mock('@/features/sync/sync-runner', () => ({ getSyncStatus: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));

const pick = jest.mocked(pickTextFile);

async function press(name: string) {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb = await createTestDb();
  seedDefaults(mockDb.db);
  jest.mocked(useDbKind).mockReturnValue('real');
  jest.mocked(getSyncStatus).mockReturnValue({ running: false, error: null, offline: false });
});

afterEach(() => mockDb.close());

async function show() {
  await render(
    <ThemeProvider>
      <ToastProvider>
        <BackupScreen />
      </ToastProvider>
    </ThemeProvider>,
  );
}

async function sampleBackup(): Promise<{ text: string; transactions: number }> {
  const other = await createTestDb();
  seedDefaults(other.db);
  seedSampleMonth(other.db, monthOf(AT), AT);
  const result = { text: createBackup(other.db, AT), transactions: countTransactions(other.db) };
  other.close();
  return result;
}

it('saves a backup as a JSON file', async () => {
  await show();
  await press('Save backup');
  const [name, text] = jest.mocked(shareTextFile).mock.calls[0];
  expect(name).toMatch(/^pitaka-backup-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(text)).toMatchObject({ app: 'pitaka', version: 1 });
});

it('shows what is in the file, and restores it only after a yes', async () => {
  const { text, transactions } = await sampleBackup();
  pick.mockResolvedValue(text);
  await show();

  await press('Choose a backup file');
  expect(screen.getByText(/backup from 12 Dec 2026/)).toBeTruthy();
  expect(screen.getByText(new RegExp(`has ${transactions} transactions`))).toBeTruthy();
  await press('Cancel');
  expect(countTransactions(mockDb.db)).toBe(0);

  await press('Choose a backup file');
  await press('Replace');
  expect(countTransactions(mockDb.db)).toBe(transactions);
  expect(screen.getByText(`Restored ${transactions} transactions`)).toBeTruthy();
});

it('does nothing when no file was chosen', async () => {
  pick.mockResolvedValue(null);
  await show();
  await press('Choose a backup file');
  expect(screen.queryByText('Replace')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('explains a file that is not a backup', async () => {
  pick.mockResolvedValue('hello');
  await show();
  await press('Choose a backup file');
  expect(screen.getByText('This file is not a Pitaka backup.')).toBeTruthy();
  expect(screen.queryByText('Replace')).toBeNull();
});

it('waits for a running sync', async () => {
  pick.mockResolvedValue((await sampleBackup()).text);
  jest.mocked(getSyncStatus).mockReturnValue({ running: true, error: null, offline: false });
  await show();
  await press('Choose a backup file');
  await press('Replace');
  expect(screen.getByText(/syncing right now/)).toBeTruthy();
  expect(countTransactions(mockDb.db)).toBe(0);
});

it('offers nothing in demo mode', async () => {
  jest.mocked(useDbKind).mockReturnValue('demo');
  await show();
  expect(screen.getByText(/Turn it off to back up/)).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});
