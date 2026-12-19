import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

import { budgets, categories, transactions, wallets } from '@/db/schema';
import { seedDefaults } from '@/db/seed';
import { getSetting, SETTING_KEYS } from '@/db/settings-repo';
import type { Db } from '@/db/types';
import { ApiError, OfflineError } from '@/features/account/api';
import { createBill, markBillPaid } from '@/features/bills/bill-repo';
import { setBudget } from '@/features/budgets/budget-repo';
import {
  createCategory,
  listCategories,
  updateCategory,
} from '@/features/categories/category-repo';
import { seedSampleMonth } from '@/features/demo/sample-data';
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from '@/features/transactions/transaction-repo';
import { createWallet, deleteWallet, listWalletBalances } from '@/features/wallets/wallet-repo';
import { monthOf } from '@/lib/dates';
import { createSyncServer, usesRealApi, type TestServer } from '@/test-utils/sync-server';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import { releaseFromAccount, syncNow, SyncStopped, unsentRows, type SyncApi } from '../sync-engine';
import { SYNCED, SYNCED_NAMES } from '../wire';

const START = new Date('2026-12-19T09:00:00+08:00').getTime();
const DECEMBER = monthOf(START);
let clock = START;
let server: TestServer;
let opened: TestDb[] = [];

/** A phone: its own database, starting with the default categories and a Cash wallet. */
async function phone(): Promise<Db> {
  const testDb = await createTestDb();
  opened.push(testDb);
  seedDefaults(testDb.db);
  return testDb.db;
}

const sync = (db: Db, api: SyncApi = server.api) => syncNow(db, server.accountId, api);

function later(ms = 1000) {
  clock += ms;
}

const food = (db: Db) => listCategories(db, 'expense').find((c) => c.name === 'Food')!;
const cash = (db: Db) => listWalletBalances(db).find((w) => w.name === 'Cash')!;

function spend(db: Db, amountCentavos: number, note = '') {
  return createTransaction(db, {
    type: 'expense',
    amountCentavos,
    walletId: cash(db).id,
    categoryId: food(db).id,
    note,
    occurredAt: clock,
  });
}

/** Everything that syncs, in a fixed order, to compare two phones. */
function contents(db: Db) {
  return Object.fromEntries(
    SYNCED_NAMES.map((name) => [
      name,
      db.select().from(SYNCED[name]).orderBy(SYNCED[name].id).all(),
    ]),
  );
}

function expectSame(a: Db, b: Db) {
  expect(contents(a)).toEqual(contents(b));
  expect(unsentRows(a)).toEqual([]);
  expect(unsentRows(b)).toEqual([]);
}

beforeEach(async () => {
  clock = START;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  server = await createSyncServer();
});

afterEach(() => {
  jest.restoreAllMocks();
  opened.forEach((db) => db.close());
  opened = [];
});

describe(`sync against ${usesRealApi ? 'the real API' : 'the in-memory server'}`, () => {
  it('copies a whole month to a new phone, with the same balances', async () => {
    const a = await phone();
    seedSampleMonth(a, DECEMBER, START);
    later();
    await sync(a);
    const b = await phone();
    await sync(b);
    await sync(a);

    expectSame(a, b);
    expect(listWalletBalances(b)).toEqual(listWalletBalances(a));
    // The new phone's own starter wallet and categories were merged, not doubled.
    expect(listCategories(b, 'expense').filter((c) => c.name === 'Food')).toHaveLength(1);
  });

  it('keeps what a phone already had when it joins an account', async () => {
    const a = await phone();
    const b = await phone();
    spend(a, 100_00, 'from a');
    spend(b, 50_00, 'from b');
    setBudget(b, { categoryId: food(b).id, amountCentavos: 3000_00 });
    await sync(a);
    later();
    await sync(b);
    await sync(a);

    expectSame(a, b);
    const notes = a.select().from(transactions).all();
    expect(notes.map((t) => t.note).sort()).toEqual(['from a', 'from b']);
    expect(new Set(notes.map((t) => t.categoryId))).toEqual(new Set([food(a).id]));
    expect(a.select().from(budgets).get()?.categoryId).toBe(food(a).id);
    // Both Cash wallets stay: b's was in use, and guessing that they are the same could be wrong.
    expect(listWalletBalances(a).map((w) => w.balanceCentavos)).toEqual(
      expect.arrayContaining([-100_00, -50_00]),
    );
  });

  it('keeps the later of two edits, whichever phone syncs first', async () => {
    const a = await phone();
    const one = spend(a, 100_00);
    const two = spend(a, 200_00);
    await sync(a);
    const b = await phone();
    await sync(b);
    const edit = (db: Db, id: string, amountCentavos: number) =>
      updateTransaction(db, id, {
        type: 'expense',
        amountCentavos,
        walletId: cash(db).id,
        categoryId: food(db).id,
        note: '',
        occurredAt: START,
      });

    later();
    edit(a, one.id, 1_00);
    edit(b, two.id, 4_00);
    later();
    edit(b, one.id, 2_00);
    edit(a, two.id, 3_00);
    await sync(a);
    await sync(b);
    await sync(a);

    expectSame(a, b);
    const amount = (id: string) =>
      a.select().from(transactions).where(eq(transactions.id, id)).get()?.amountCentavos;
    expect(amount(one.id)).toBe(2_00);
    expect(amount(two.id)).toBe(3_00);
  });

  it('deletes on the other phone too', async () => {
    const a = await phone();
    const t = spend(a, 100_00);
    await sync(a);
    const b = await phone();
    await sync(b);
    later();
    deleteTransaction(b, t.id);
    await sync(b);
    await sync(a);
    expectSame(a, b);
    expect(cash(a).balanceCentavos).toBe(0);
  });

  it('brings a deleted wallet back when another phone was still using it', async () => {
    const a = await phone();
    const trip = createWallet(a, {
      name: 'Trip',
      type: 'cash',
      color: 'graphite',
      icon: 'cash-outline',
      openingBalanceCentavos: 0,
    });
    await sync(a);
    const b = await phone();
    await sync(b);
    later();
    deleteWallet(a, trip.id);
    createTransaction(b, {
      type: 'expense',
      amountCentavos: 75_00,
      walletId: trip.id,
      categoryId: food(b).id,
      note: '',
      occurredAt: START,
    });
    later();
    await sync(a);
    await sync(b);
    await sync(a);
    expectSame(a, b);
    expect(listWalletBalances(a).find((w) => w.id === trip.id)?.balanceCentavos).toBe(-75_00);
  });

  it('merges a category both phones made, with its budget and transactions', async () => {
    const a = await phone();
    await sync(a);
    const b = await phone();
    await sync(b);
    const add = (db: Db, name: string) =>
      createCategory(db, { kind: 'expense', name, icon: 'paw-outline' });
    const petsA = add(a, 'Pets');
    const petsB = add(b, 'pets');
    setBudget(a, { categoryId: petsA.id, amountCentavos: 500_00 });
    later();
    setBudget(b, { categoryId: petsB.id, amountCentavos: 900_00 });
    const fromB = createTransaction(b, {
      type: 'expense',
      amountCentavos: 10_00,
      walletId: cash(b).id,
      categoryId: petsB.id,
      note: '',
      occurredAt: START,
    });
    later();
    await sync(a);
    await sync(b);
    await sync(a);

    expectSame(a, b);
    expect(listCategories(a, 'expense').filter((c) => /pets/i.test(c.name))).toEqual([
      expect.objectContaining({ id: petsA.id }),
    ]);
    const moved = a.select().from(transactions).where(eq(transactions.id, fromB.id)).get();
    expect(moved?.categoryId).toBe(petsA.id);
    const left = a.select().from(budgets).all();
    expect(left.filter((x) => x.deletedAt === null)).toEqual([
      expect.objectContaining({ categoryId: petsA.id, amountCentavos: 900_00 }),
    ]);
  });

  it('does not lose an edit to a transaction whose category is merged in the same sync', async () => {
    const a = await phone();
    const t = spend(a, 100_00);
    await sync(a);
    const b = await phone();
    await sync(b);
    later();
    // a renames Food, then b makes a category with that name and corrects the amount.
    updateCategory(a, food(a).id, { name: 'Eating out', icon: 'cafe-outline' });
    const made = createCategory(b, {
      kind: 'expense',
      name: 'Eating out',
      icon: 'cafe-outline',
    });
    later();
    updateTransaction(b, t.id, {
      type: 'expense',
      amountCentavos: 42_00,
      walletId: cash(b).id,
      categoryId: food(b).id,
      note: 'corrected',
      occurredAt: START,
    });
    later();
    await sync(b);
    await sync(a);
    await sync(b);
    expectSame(a, b);
    const result = a.select().from(transactions).where(eq(transactions.id, t.id)).get();
    expect(result).toMatchObject({ amountCentavos: 42_00, note: 'corrected', categoryId: made.id });
  });

  it('lets two categories swap names without moving their transactions', async () => {
    const a = await phone();
    const [one, two] = listCategories(a, 'expense');
    for (const { id } of [one, two]) {
      createTransaction(a, {
        type: 'expense',
        amountCentavos: 100_00,
        walletId: cash(a).id,
        categoryId: id,
        note: id,
        occurredAt: START,
      });
    }
    await sync(a);
    const b = await phone();
    await sync(b);
    const icon = 'cafe-outline';
    const names = [one.name, two.name];
    later();
    updateCategory(a, one.id, { name: 'Temporary', icon });
    updateCategory(a, two.id, { name: names[0], icon });
    updateCategory(a, one.id, { name: names[1], icon });
    await sync(a);
    await sync(b);
    expectSame(a, b);
    const spent = b.select().from(transactions).all();
    expect(spent.map((t) => t.categoryId)).toEqual(spent.map((t) => t.note));
  });

  it('syncs bills, and paying one', async () => {
    const a = await phone();
    const bill = createBill(a, {
      name: 'Internet',
      amountCentavos: 1699_00,
      walletId: cash(a).id,
      categoryId: food(a).id,
      dueDay: 31,
      remindDaysBefore: 3,
    });
    await sync(a);
    const b = await phone();
    await sync(b);
    later();
    markBillPaid(b, bill.id, DECEMBER);
    await sync(b);
    await sync(a);
    expectSame(a, b);
    expect(cash(a).balanceCentavos).toBe(-1699_00);
  });

  it('sends and fetches more records than fit in one request', async () => {
    const a = await phone();
    const { id, ...first } = spend(a, 1_00);
    a.transaction((tx) => {
      for (let n = 1; n < 1100; n++) {
        tx.insert(transactions)
          .values({ ...first, id: randomUUID() })
          .run();
      }
    });
    await sync(a);
    const b = await phone();
    await sync(b);
    await sync(a);
    expectSame(a, b);
    expect(b.select().from(transactions).all()).toHaveLength(1100);
  });

  it('still sends an edit made while a push was on its way', async () => {
    const a = await phone();
    const t = spend(a, 100_00);
    await sync(a, async (path, options) => {
      const answer = await server.api(path, options);
      if (options?.method === 'POST') {
        later();
        deleteTransaction(a, t.id);
      }
      return answer;
    });
    expect(unsentRows(a).map(({ row }) => row.id)).toEqual([t.id]);
    await sync(a);
    const b = await phone();
    await sync(b);
    expect(cash(b).balanceCentavos).toBe(0);
  });

  it('recovers when the reply to a push is lost', async () => {
    const a = await phone();
    spend(a, 100_00);
    const losesReplies: SyncApi = async (path, options) => {
      const answer = await server.api(path, options);
      if (options?.method === 'POST') {
        throw new OfflineError();
      }
      return answer;
    };
    await expect(sync(a, losesReplies)).rejects.toThrow(OfflineError);
    expect(getSetting(a, SETTING_KEYS.lastSyncedAt)).toBeUndefined();
    await sync(a);
    const b = await phone();
    await sync(b);
    expectSame(a, b);
    expect(b.select().from(transactions).all()).toHaveLength(1);
  });

  it('pulls and tries again when another phone pushes in between', async () => {
    const a = await phone();
    await sync(a);
    const b = await phone();
    await sync(b);
    later();
    spend(a, 1_00, 'a');
    spend(b, 2_00, 'b');
    let first = true;
    await sync(a, async (path, options) => {
      if (options?.method === 'POST' && first) {
        first = false;
        await sync(b);
      }
      return server.api(path, options);
    });
    await sync(b);
    expectSame(a, b);
    expect(a.select().from(transactions).all()).toHaveLength(2);
  });

  it('changes nothing after being stopped', async () => {
    const a = await phone();
    seedSampleMonth(a, DECEMBER, START);
    await sync(a);
    const b = await phone();
    const before = contents(b);
    await expect(syncNow(b, server.accountId, server.api, () => true)).rejects.toThrow(SyncStopped);
    expect(contents(b)).toEqual(before);
  });

  it('copies the data into a different account once released', async () => {
    const a = await phone();
    spend(a, 100_00);
    await sync(a);
    server = await createSyncServer();
    releaseFromAccount(a);
    await sync(a);
    const b = await phone();
    await sync(b);
    expectSame(a, b);
    expect(cash(b).balanceCentavos).toBe(-100_00);
  });

  it('starts over when the server was restored from an older copy', async () => {
    const a = await phone();
    spend(a, 100_00);
    await sync(a);
    const old = server;
    const fresh = await createSyncServer();
    server = { accountId: old.accountId, api: fresh.api };
    await sync(a);
    const b = await phone();
    await sync(b);
    expectSame(a, b);
    expect(cash(b).balanceCentavos).toBe(-100_00);
  });

  it('refuses data from a newer version instead of dropping part of it', async () => {
    const a = await phone();
    await sync(a);
    const b = await phone();
    const newer: SyncApi = async (path, options) => {
      const answer = (await server.api(path, options)) as { wallets?: object[] };
      answer.wallets = answer.wallets?.map((w) => ({ ...w, currency: 'USD' }));
      return answer;
    };
    await expect(sync(b, newer)).rejects.toThrow('Update the app to sync');
    expect(b.select().from(wallets).all()).toHaveLength(1);
  });

  it('gives up with a message when other phones never stop', async () => {
    const a = await phone();
    const busy: SyncApi = async (path, options) => {
      if (options?.method === 'POST') {
        throw new ApiError(409, 'Pull first');
      }
      return server.api(path, options);
    };
    await expect(sync(a, busy)).rejects.toThrow('Try again in a moment');
  });

  it('sends nothing when nothing changed', async () => {
    const a = await phone();
    await sync(a);
    const calls: string[] = [];
    await sync(a, (path, options) => {
      calls.push(path);
      return server.api(path, options);
    });
    expect(calls).toHaveLength(1);
    expect(a.select().from(categories).all().length).toBeGreaterThan(10);
  });
});
