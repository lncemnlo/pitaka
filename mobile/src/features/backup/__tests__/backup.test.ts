import { eq } from 'drizzle-orm';

import { subscribeToChanges } from '@/db/changes';
import { transactions, wallets } from '@/db/schema';
import { seedDefaults } from '@/db/seed';
import { setSetting, getSetting, SETTING_KEYS } from '@/db/settings-repo';
import type { Db } from '@/db/types';
import { seedSampleMonth } from '@/features/demo/sample-data';
import { syncNow } from '@/features/sync/sync-engine';
import { SYNCED, SYNCED_NAMES } from '@/features/sync/wire';
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from '@/features/transactions/transaction-repo';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { monthOf } from '@/lib/dates';
import { createSyncServer, type TestServer } from '@/test-utils/sync-server';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import {
  BACKUP_VERSION,
  backupFileName,
  countTransactions,
  createBackup,
  readBackup,
  restoreBackup,
  transactionsIn,
} from '../backup';

const AT = new Date(2026, 11, 19, 9).getTime();
let opened: TestDb[] = [];
let clock = AT;

async function emptyPhone(): Promise<Db> {
  const testDb = await createTestDb();
  opened.push(testDb);
  seedDefaults(testDb.db);
  return testDb.db;
}

async function usedPhone(): Promise<Db> {
  const db = await emptyPhone();
  seedSampleMonth(db, monthOf(AT), AT);
  return db;
}

function contents(db: Db) {
  return SYNCED_NAMES.map((name) => db.select().from(SYNCED[name]).orderBy(SYNCED[name].id).all());
}

function firstExpense(db: Db) {
  return db.select().from(transactions).where(eq(transactions.type, 'expense')).all()[0];
}

type Json = Record<string, any>;

/** The backup of a used phone after someone changed the file. */
async function edited(change: (file: Json) => void): Promise<string> {
  const file = JSON.parse(createBackup(await usedPhone(), AT)) as Json;
  change(file);
  return JSON.stringify(file);
}

beforeEach(() => {
  clock = AT;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});

afterEach(() => {
  jest.restoreAllMocks();
  opened.forEach((db) => db.close());
  opened = [];
});

describe('backup and restore', () => {
  it('brings every record back on a new phone, with the same balances', async () => {
    const old = await usedPhone();
    deleteTransaction(old, firstExpense(old).id);
    const fresh = await emptyPhone();

    const backup = readBackup(createBackup(old, AT));
    restoreBackup(fresh, backup);

    expect(contents(fresh)).toEqual(contents(old));
    expect(contents(old).every((rows) => rows.length > 0)).toBe(true);
    expect(listWalletBalances(fresh)).toEqual(listWalletBalances(old));
    expect(backup.createdAt).toBe(AT);
  });

  it('replaces what was on the phone instead of adding to it', async () => {
    const db = await usedPhone();
    const text = createBackup(db, AT);
    const before = contents(db);
    const { walletId, categoryId } = firstExpense(db);
    createTransaction(db, {
      type: 'expense',
      amountCentavos: 5000,
      walletId,
      categoryId: categoryId!,
      note: 'after the backup',
      occurredAt: AT,
    });

    restoreBackup(db, readBackup(text));

    expect(contents(db)).toEqual(before);
  });

  it('counts only transactions that are not deleted', async () => {
    const db = await usedPhone();
    const all = countTransactions(db);
    deleteTransaction(db, firstExpense(db).id);

    expect(countTransactions(db)).toBe(all - 1);
    expect(transactionsIn(readBackup(createBackup(db, AT)))).toBe(all - 1);
  });

  it('tells the screens to refresh', async () => {
    const db = await usedPhone();
    const backup = readBackup(createBackup(db, AT));
    const heard: string[] = [];
    const stop = subscribeToChanges((tables) => heard.push(...tables));
    restoreBackup(db, backup);
    stop();
    expect(heard).toEqual(expect.arrayContaining(SYNCED_NAMES));
  });

  it('leaves settings alone', async () => {
    const db = await usedPhone();
    setSetting(db, SETTING_KEYS.hideAmounts, '1');
    restoreBackup(db, readBackup(createBackup(await emptyPhone(), AT)));
    expect(getSetting(db, SETTING_KEYS.hideAmounts)).toBe('1');
    expect(getSetting(db, SETTING_KEYS.seedVersion)).toBe('1');
  });

  it('names the file after the day', () => {
    expect(backupFileName(AT)).toBe('pitaka-backup-2026-12-19.json');
  });

  it('restores 5,000 transactions', async () => {
    const db = await usedPhone();
    const row = firstExpense(db);
    const file = JSON.parse(createBackup(db, AT)) as Json;
    const record = file.transactions.find((t: Json) => t.id === row.id);
    file.transactions = Array.from({ length: 5000 }, (_, i) => ({ ...record, id: `t-${i}` }));
    restoreBackup(db, readBackup(JSON.stringify(file)));
    expect(countTransactions(db)).toBe(5000);
  }, 20_000);
});

describe('files that cannot be restored', () => {
  it.each([
    ['a photo', '\u0089PNG'],
    ['an empty file', ''],
    ['other JSON', '{"name":"something"}'],
    ['a JSON list', '[]'],
  ])('refuses %s', (_, text) => {
    expect(() => readBackup(text)).toThrow('This file is not a Pitaka backup.');
  });

  it('asks for an update when the backup is from a newer version', async () => {
    const text = await edited((file) => (file.version = BACKUP_VERSION + 1));
    expect(() => readBackup(text)).toThrow(/newer Pitaka/);
  });

  it.each<[string, (file: Json) => void]>([
    ['a missing list', (f) => delete f.bills],
    ['an unknown field', (f) => (f.wallets[0].extra = 1)],
    ['an amount with a fraction', (f) => (f.transactions[0].amount_centavos = 10.5)],
    ['no wallets', (f) => (f.wallets = [])],
    ['only archived wallets', (f) => f.wallets.forEach((w: Json) => (w.archived = true))],
  ])('refuses %s', async (_, change) => {
    const text = await edited(change);
    expect(() => readBackup(text)).toThrow(/damaged/);
  });

  it.each<[string, (file: Json) => void]>([
    ['a wallet that is not in the file', (f) => (f.transactions[0].wallet_id = 'gone')],
    ['a negative amount', (f) => (f.transactions[0].amount_centavos = -1)],
    ['the same record twice', (f) => f.transactions.push(f.transactions[0])],
  ])('changes nothing when the database refuses %s', async (_, change) => {
    const backup = readBackup(await edited(change));
    const db = await usedPhone();
    const before = contents(db);

    expect(() => restoreBackup(db, backup)).toThrow(/Nothing on this phone changed/);

    expect(contents(db)).toEqual(before);
  });
});

describe('restoring on a phone that syncs', () => {
  let server: TestServer;

  beforeEach(async () => {
    server = await createSyncServer();
  });

  it('keeps later edits from the account, and drops nothing that is on the server', async () => {
    const db = await usedPhone();
    const sync = () => syncNow(db, server.accountId, server.api);
    await sync();
    const text = createBackup(db, AT);

    clock += 60_000;
    const row = firstExpense(db);
    updateTransaction(db, row.id, {
      type: 'expense',
      amountCentavos: 777,
      walletId: row.walletId,
      categoryId: row.categoryId!,
      note: 'edited after the backup',
      occurredAt: row.occurredAt,
    });
    const added = createTransaction(db, {
      type: 'expense',
      amountCentavos: 888,
      walletId: row.walletId,
      categoryId: row.categoryId!,
      note: 'added after the backup',
      occurredAt: AT,
    });
    await sync();
    const latest = contents(db);

    restoreBackup(db, readBackup(text));
    expect(contents(db)).not.toEqual(latest);
    await sync();

    expect(contents(db)).toEqual(latest);
    expect(added).toBeTruthy();
  });
});

it('has a new version number whenever the records change', () => {
  // If this fails, raise BACKUP_VERSION, make readBackup accept the older files, then update it.
  const fields = Object.fromEntries(
    SYNCED_NAMES.map((name) => [name, Object.keys(SYNCED[name]).filter((k) => k !== 'enableRLS')]),
  );
  expect({ version: BACKUP_VERSION, fields }).toMatchSnapshot();
  expect(Object.keys(wallets)).toContain('last4');
});
