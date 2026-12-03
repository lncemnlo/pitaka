/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { transactions } from '@/db/schema';
import { seedDefaults } from '@/db/seed';
import { listCategories, setCategoryArchived } from '@/features/categories/category-repo';
import {
  createWallet,
  listWalletBalances,
  setWalletArchived,
} from '@/features/wallets/wallet-repo';
import { ValidationError } from '@/lib/errors';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import { exportCsv, exportRows } from '../export-rows';
import {
  createTransaction,
  deleteTransaction,
  restoreTransaction,
  type TransactionInput,
} from '../transaction-repo';

let t: TestDb;
let cash: string;
let gcash: string;
let food: string;
let salary: string;

const day = (d: number, h = 12) => new Date(2026, 10, d, h).getTime();
const FROM = day(1, 0);
const TO = day(30, 0);

function expense(amount: number, extra: Partial<TransactionInput> = {}): TransactionInput {
  return {
    type: 'expense',
    amountCentavos: amount,
    walletId: cash,
    categoryId: food,
    occurredAt: day(10),
    ...extra,
  };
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
  food = listCategories(t.db, 'expense').find((c) => c.name === 'Food')!.id;
  salary = listCategories(t.db, 'income').find((c) => c.name === 'Salary')!.id;
});
afterEach(() => t.close());

describe('exportRows', () => {
  it('includes a row exactly at from and excludes one exactly at to', () => {
    createTransaction(t.db, expense(100, { occurredAt: FROM }));
    createTransaction(t.db, expense(200, { occurredAt: TO }));
    createTransaction(t.db, expense(300, { occurredAt: FROM - 1 }));
    createTransaction(t.db, expense(400, { occurredAt: TO - 1 }));
    expect(exportRows(t.db, FROM, TO).map((r) => r.amountCentavos)).toEqual([100, 400]);
  });

  it('orders oldest first by occurred_at', () => {
    createTransaction(t.db, expense(300, { occurredAt: day(20) }));
    createTransaction(t.db, expense(100, { occurredAt: day(5) }));
    createTransaction(t.db, expense(200, { occurredAt: day(12) }));
    expect(exportRows(t.db, FROM, TO).map((r) => r.amountCentavos)).toEqual([100, 200, 300]);
  });

  it('breaks occurred_at ties by created_at', () => {
    const first = createTransaction(t.db, expense(100));
    const second = createTransaction(t.db, expense(200));
    // Same occurredAt; make the first-inserted row the newer one.
    t.db.update(transactions).set({ createdAt: 2000 }).where(eq(transactions.id, first.id)).run();
    t.db.update(transactions).set({ createdAt: 1000 }).where(eq(transactions.id, second.id)).run();
    expect(exportRows(t.db, FROM, TO).map((r) => r.amountCentavos)).toEqual([200, 100]);
  });

  it('excludes deleted rows and brings them back when restored', () => {
    const keep = createTransaction(t.db, expense(100));
    const gone = createTransaction(t.db, expense(200));
    deleteTransaction(t.db, gone.id);
    expect(exportRows(t.db, FROM, TO).map((r) => r.amountCentavos)).toEqual([100]);
    restoreTransaction(t.db, gone.id);
    expect(exportRows(t.db, FROM, TO)).toHaveLength(2);
    expect(keep.id).not.toBe(gone.id);
  });

  it('maps expense, income and transfer rows', () => {
    createTransaction(t.db, expense(12550, { occurredAt: day(3), note: 'Lunch' }));
    createTransaction(t.db, {
      type: 'income',
      amountCentavos: 500000,
      walletId: gcash,
      categoryId: salary,
      occurredAt: day(4),
    });
    createTransaction(t.db, {
      type: 'transfer',
      amountCentavos: 20000,
      walletId: cash,
      toWalletId: gcash,
      occurredAt: day(5),
    });
    expect(exportRows(t.db, FROM, TO)).toEqual([
      {
        date: day(3),
        type: 'expense',
        amountCentavos: 12550,
        wallet: 'Cash',
        category: 'Food',
        note: 'Lunch',
      },
      {
        date: day(4),
        type: 'income',
        amountCentavos: 500000,
        wallet: 'GCash',
        category: 'Salary',
        note: '',
      },
      {
        date: day(5),
        type: 'transfer',
        amountCentavos: 20000,
        wallet: 'Cash to GCash',
        category: '',
        note: '',
      },
    ]);
  });

  it('still shows names of archived wallets and categories', () => {
    createTransaction(t.db, expense(100, { walletId: cash, categoryId: food }));
    createTransaction(t.db, {
      type: 'transfer',
      amountCentavos: 200,
      walletId: gcash,
      toWalletId: cash,
      occurredAt: day(11),
    });
    setWalletArchived(t.db, cash, true);
    setCategoryArchived(t.db, food, true);
    const rows = exportRows(t.db, FROM, TO);
    expect(rows.map((r) => r.wallet)).toEqual(['Cash', 'GCash to Cash']);
    expect(rows[0].category).toBe('Food');
  });

  it('exports a null note as an empty string', () => {
    createTransaction(t.db, expense(100));
    expect(exportRows(t.db, FROM, TO)[0].note).toBe('');
  });

  it('throws a ValidationError when from >= to', () => {
    expect(() => exportRows(t.db, FROM, FROM)).toThrow(ValidationError);
    expect(() => exportRows(t.db, TO, FROM)).toThrow(ValidationError);
  });
});

describe('exportCsv', () => {
  const HEADER = 'Date,Type,Amount,Wallet,Category,Note';

  it('starts with the header and has one CRLF-separated line per transaction', () => {
    createTransaction(t.db, expense(12550, { occurredAt: day(3) }));
    createTransaction(t.db, expense(500, { occurredAt: day(4), note: 'a, b' }));
    const lines = exportCsv(t.db, FROM, TO).split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(HEADER);
    expect(lines[1]).toBe('2026-11-03,expense,125.50,Cash,Food,');
    expect(lines[2]).toBe('2026-11-04,expense,5.00,Cash,Food,"a, b"');
  });

  it('is just the header for an empty range', () => {
    expect(exportCsv(t.db, FROM, TO)).toBe(HEADER);
  });
});
