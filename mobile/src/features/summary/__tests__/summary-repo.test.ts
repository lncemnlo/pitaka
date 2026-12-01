/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { listCategories } from '@/features/categories/category-repo';
import { createTransaction } from '@/features/transactions/transaction-repo';
import { createWallet, listWalletBalances } from '@/features/wallets/wallet-repo';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import { bucketByDay, dailySpending, daysInMonth, spendingByCategory } from '../summary-repo';

const NOV = { year: 2026, month: 10 };
const at = (d: number, h = 12, month = 10) => new Date(2026, month, d, h).getTime();

describe('daysInMonth and bucketByDay', () => {
  it('knows month lengths, including leap years', () => {
    expect(daysInMonth(NOV)).toBe(30);
    expect(daysInMonth({ year: 2028, month: 1 })).toBe(29);
    expect(daysInMonth({ year: 2026, month: 1 })).toBe(28);
  });

  it('adds amounts to their local day and ignores other months', () => {
    const days = bucketByDay(
      [
        { amountCentavos: 100, occurredAt: at(1, 0) },
        { amountCentavos: 200, occurredAt: at(1, 23) },
        { amountCentavos: 300, occurredAt: at(30, 23) },
        { amountCentavos: 999, occurredAt: at(1, 12, 11) },
      ],
      NOV,
    );
    expect(days).toHaveLength(30);
    expect(days[0]).toBe(300);
    expect(days[29]).toBe(300);
    expect(days.reduce((a, b) => a + b, 0)).toBe(600);
  });
});

describe('summary queries', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await createTestDb();
    seedDefaults(t.db);
  });

  afterEach(() => t.close());

  it('totals spending per category and per day, leaving out income and transfers', () => {
    const cash = listWalletBalances(t.db)[0].id;
    const gcash = createWallet(t.db, {
      name: 'GCash',
      type: 'ewallet',
      color: 'midnight',
      icon: 'phone-portrait-outline',
      openingBalanceCentavos: 0,
    }).id;
    const cats = listCategories(t.db, 'expense');
    const food = cats.find((c) => c.name === 'Food')!.id;
    const transport = cats.find((c) => c.name === 'Transport')!.id;
    const salary = listCategories(t.db, 'income').find((c) => c.name === 'Salary')!.id;
    const base = { walletId: cash, occurredAt: at(2) };

    createTransaction(t.db, { ...base, type: 'expense', amountCentavos: 18900, categoryId: food });
    createTransaction(t.db, {
      ...base,
      type: 'expense',
      amountCentavos: 2600,
      categoryId: food,
      occurredAt: at(5),
    });
    createTransaction(t.db, {
      ...base,
      type: 'expense',
      amountCentavos: 50000,
      categoryId: transport,
    });
    createTransaction(t.db, {
      ...base,
      type: 'income',
      amountCentavos: 600000,
      categoryId: salary,
    });
    createTransaction(t.db, {
      ...base,
      type: 'transfer',
      amountCentavos: 50000,
      toWalletId: gcash,
    });

    expect(spendingByCategory(t.db, NOV).map((c) => [c.name, c.totalCentavos])).toEqual([
      ['Transport', 50000],
      ['Food', 21500],
    ]);
    const days = dailySpending(t.db, NOV);
    expect(days[1]).toBe(68900);
    expect(days[4]).toBe(2600);
  });
});
