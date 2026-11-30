/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { listCategories, setCategoryArchived } from '@/features/categories/category-repo';
import {
  createWallet,
  listWalletBalances,
  setWalletArchived,
} from '@/features/wallets/wallet-repo';
import { ValidationError } from '@/lib/errors';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import {
  categoriesByUsage,
  createTransaction,
  defaultWalletId,
  deleteTransaction,
  getTransaction,
  listTransactions,
  restoreTransaction,
  totalsForRange,
  updateTransaction,
  type TransactionInput,
} from '../transaction-repo';

let t: TestDb;
let cash: string;
let gcash: string;
let food: string;
let transport: string;
let salary: string;

const day = (d: number, h = 12) => new Date(2026, 10, d, h).getTime();

function expense(amount: number, extra: Partial<TransactionInput> = {}): TransactionInput {
  return {
    type: 'expense',
    amountCentavos: amount,
    walletId: cash,
    categoryId: food,
    occurredAt: day(30),
    ...extra,
  };
}

function balances() {
  return Object.fromEntries(listWalletBalances(t.db).map((w) => [w.name, w.balanceCentavos]));
}

beforeEach(async () => {
  t = await createTestDb();
  seedDefaults(t.db);
  cash = listWalletBalances(t.db)[0].id;
  gcash = createWallet(t.db, {
    name: 'GCash',
    type: 'ewallet',
    color: 'midnight',
    icon: 'phone-portrait-outline',
    openingBalanceCentavos: 100000,
  }).id;
  const expenseCats = listCategories(t.db, 'expense');
  food = expenseCats.find((c) => c.name === 'Food')!.id;
  transport = expenseCats.find((c) => c.name === 'Transport')!.id;
  salary = listCategories(t.db, 'income').find((c) => c.name === 'Salary')!.id;
});
afterEach(() => t.close());

describe('createTransaction', () => {
  it('records an expense, income and transfer and updates balances', () => {
    createTransaction(t.db, expense(18900));
    createTransaction(t.db, {
      type: 'income',
      amountCentavos: 600000,
      walletId: cash,
      categoryId: salary,
      occurredAt: day(29),
    });
    createTransaction(t.db, {
      type: 'transfer',
      amountCentavos: 50000,
      walletId: cash,
      toWalletId: gcash,
      occurredAt: day(30),
    });
    expect(balances()).toEqual({ Cash: 600000 - 18900 - 50000, GCash: 100000 + 50000 });
  });

  it('trims the note and stores an empty note as null', () => {
    const a = createTransaction(t.db, expense(100, { note: '  Jollibee  ' }));
    const b = createTransaction(t.db, expense(100, { note: '   ' }));
    expect(a.note).toBe('Jollibee');
    expect(b.note).toBeNull();
  });

  it('rejects a zero amount', () => {
    expect(() => createTransaction(t.db, expense(0))).toThrow('Enter an amount');
  });

  it('rejects an income category on an expense (kinds must match)', () => {
    expect(() => createTransaction(t.db, expense(100, { categoryId: salary }))).toThrow(
      ValidationError,
    );
  });

  it('rejects an expense without a category', () => {
    expect(() => createTransaction(t.db, expense(100, { categoryId: null }))).toThrow(
      'Choose a category',
    );
  });

  it('drops a category sent with a transfer instead of failing the database check', () => {
    const tx = createTransaction(t.db, {
      type: 'transfer',
      amountCentavos: 100,
      walletId: cash,
      toWalletId: gcash,
      categoryId: food,
      occurredAt: day(30),
    });
    expect(tx.categoryId).toBeNull();
  });

  it('rejects a transfer to the same wallet or with no destination', () => {
    const base = {
      type: 'transfer' as const,
      amountCentavos: 100,
      walletId: cash,
      occurredAt: day(30),
    };
    expect(() => createTransaction(t.db, { ...base, toWalletId: cash })).toThrow(
      'Choose a different wallet',
    );
    expect(() => createTransaction(t.db, base)).toThrow('Choose where the money goes');
  });

  it('rejects archived wallets and hidden categories for new transactions', () => {
    setWalletArchived(t.db, gcash, true);
    expect(() => createTransaction(t.db, expense(100, { walletId: gcash }))).toThrow(
      'Choose a wallet',
    );
    setCategoryArchived(t.db, transport, true);
    expect(() => createTransaction(t.db, expense(100, { categoryId: transport }))).toThrow(
      'Choose a category',
    );
  });

  it('remembers the wallet used last for next time', () => {
    expect(defaultWalletId(t.db)).toBe(cash);
    createTransaction(t.db, expense(100, { walletId: gcash }));
    expect(defaultWalletId(t.db)).toBe(gcash);
  });
});

describe('updateTransaction', () => {
  it('changes the amount and the balance follows', () => {
    const tx = createTransaction(t.db, expense(18900));
    updateTransaction(t.db, tx.id, expense(20000));
    expect(balances().Cash).toBe(-20000);
  });

  it('can turn an expense into a transfer', () => {
    const tx = createTransaction(t.db, expense(5000));
    updateTransaction(t.db, tx.id, {
      type: 'transfer',
      amountCentavos: 5000,
      walletId: cash,
      toWalletId: gcash,
      categoryId: food,
      occurredAt: day(30),
    });
    const updated = getTransaction(t.db, tx.id)!;
    expect(updated.type).toBe('transfer');
    expect(updated.categoryId).toBeNull();
  });

  it('keeps working when its wallet or category was archived later', () => {
    const tx = createTransaction(t.db, expense(100, { walletId: gcash, categoryId: transport }));
    setWalletArchived(t.db, gcash, true);
    setCategoryArchived(t.db, transport, true);
    expect(() =>
      updateTransaction(t.db, tx.id, expense(200, { walletId: gcash, categoryId: transport })),
    ).not.toThrow();
  });
});

describe('delete and undo', () => {
  it('soft-deletes, removes from balances and lists, and restores', () => {
    const tx = createTransaction(t.db, expense(18900));
    deleteTransaction(t.db, tx.id);
    expect(balances().Cash).toBe(0);
    expect(listTransactions(t.db)).toHaveLength(0);
    restoreTransaction(t.db, tx.id);
    expect(balances().Cash).toBe(-18900);
    expect(listTransactions(t.db)).toHaveLength(1);
  });
});

describe('listTransactions', () => {
  beforeEach(() => {
    createTransaction(t.db, expense(18900, { note: 'Jollibee', occurredAt: day(30, 12) }));
    createTransaction(
      t.db,
      expense(2600, { categoryId: transport, note: 'Jeep', occurredAt: day(30, 8) }),
    );
    createTransaction(
      t.db,
      expense(9900, { walletId: gcash, note: '50% off sale', occurredAt: day(15) }),
    );
    createTransaction(t.db, {
      type: 'transfer',
      amountCentavos: 50000,
      walletId: cash,
      toWalletId: gcash,
      occurredAt: day(1),
    });
    createTransaction(t.db, expense(1000, { occurredAt: new Date(2026, 9, 31, 12).getTime() })); // October
  });

  it('returns newest first with display names', () => {
    const list = listTransactions(t.db);
    expect(list.map((x) => x.note)).toEqual(['Jollibee', 'Jeep', '50% off sale', null, null]);
    expect(list[0]).toMatchObject({ categoryName: 'Food', walletName: 'Cash', toWalletName: null });
    expect(list[3]).toMatchObject({
      walletName: 'Cash',
      toWalletName: 'GCash',
      categoryName: null,
    });
  });

  it('filters by month range', () => {
    const nov = listTransactions(t.db, { from: day(1, 0), to: new Date(2026, 11, 1).getTime() });
    expect(nov).toHaveLength(4);
  });

  it('filters by wallet, including transfers into it', () => {
    expect(listTransactions(t.db, { walletId: gcash }).map((x) => x.type)).toEqual([
      'expense',
      'transfer',
    ]);
  });

  it('filters by category', () => {
    expect(listTransactions(t.db, { categoryId: transport }).map((x) => x.note)).toEqual(['Jeep']);
  });

  it('searches notes, category and wallet names, case-insensitively', () => {
    expect(listTransactions(t.db, { search: 'JOLLI' }).map((x) => x.note)).toEqual(['Jollibee']);
    expect(listTransactions(t.db, { search: 'transport' }).map((x) => x.note)).toEqual(['Jeep']);
    expect(listTransactions(t.db, { search: 'gcash' })).toHaveLength(2);
  });

  it('treats % in a search as text, not a wildcard', () => {
    expect(listTransactions(t.db, { search: '%' }).map((x) => x.note)).toEqual(['50% off sale']);
  });

  it('limits results', () => {
    expect(listTransactions(t.db, { limit: 2 })).toHaveLength(2);
  });
});

describe('totals and usage', () => {
  it('sums income and expenses for a range, ignoring transfers', () => {
    createTransaction(t.db, expense(18900));
    createTransaction(t.db, {
      type: 'income',
      amountCentavos: 600000,
      walletId: cash,
      categoryId: salary,
      occurredAt: day(30),
    });
    createTransaction(t.db, {
      type: 'transfer',
      amountCentavos: 50000,
      walletId: cash,
      toWalletId: gcash,
      occurredAt: day(30),
    });
    expect(totalsForRange(t.db, day(1, 0), new Date(2026, 11, 1).getTime())).toEqual({
      incomeCentavos: 600000,
      expenseCentavos: 18900,
    });
  });

  it('orders categories by recent use, then by list order', () => {
    createTransaction(t.db, expense(100, { categoryId: transport }));
    createTransaction(t.db, expense(100, { categoryId: transport }));
    createTransaction(t.db, expense(100, { categoryId: food }));
    const names = categoriesByUsage(t.db, 'expense', day(30)).map((c) => c.name);
    expect(names.slice(0, 3)).toEqual(['Transport', 'Food', 'Groceries']);
  });
});
