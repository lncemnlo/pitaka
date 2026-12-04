/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { isPaidFor, listBills } from '@/features/bills/bill-repo';
import { listBudgetProgress } from '@/features/budgets/budget-repo';
import { listTransactions, totalsForRange } from '@/features/transactions/transaction-repo';
import { createWallet, listWalletBalances } from '@/features/wallets/wallet-repo';
import { monthRange, type MonthRef } from '@/lib/dates';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import { seedSampleMonth } from '../sample-data';

const MONTH: MonthRef = { year: 2026, month: 10 };
const END_OF_MONTH = new Date(2026, 10, 28, 20).getTime();
const FIRST_OF_MONTH = new Date(2026, 10, 1, 0, 30).getTime();

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});

afterEach(() => t.close());

function rows(sql: string): unknown[][] {
  return t.raw.exec(sql)[0]?.values ?? [];
}

describe('seedSampleMonth', () => {
  it('creates the wallets, transactions, budgets and bills', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);

    const wallets = listWalletBalances(t.db);
    expect(wallets.map((w) => w.name).sort()).toEqual([
      'BDO Credit Card',
      'BDO Savings',
      'Cash',
      'GCash',
    ]);
    const credit = wallets.find((w) => w.type === 'credit')!;
    expect(credit.creditLimitCentavos).toBeGreaterThan(0);
    expect(credit.openingBalanceCentavos).toBeLessThan(0);

    const list = listTransactions(t.db);
    expect(list.length).toBeGreaterThanOrEqual(40);
    expect(list.length).toBeLessThanOrEqual(60);
    expect(list.some((x) => x.type === 'income' && x.categoryName === 'Salary')).toBe(true);
    expect(list.filter((x) => x.type === 'transfer').length).toBeGreaterThanOrEqual(2);
    expect(list.every((x) => x.occurredAt <= END_OF_MONTH)).toBe(true);

    expect(listBudgetProgress(t.db, MONTH)).toHaveLength(3);
    expect(listBills(t.db)).toHaveLength(3);
  });

  it('does not add a second Cash wallet', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);
    expect(listWalletBalances(t.db).filter((w) => w.name === 'Cash')).toHaveLength(1);
  });

  it('keeps every wallet balance equal to its opening balance plus its transactions', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);

    for (const wallet of listWalletBalances(t.db)) {
      const [[sum]] = rows(`
        select coalesce(sum(case
          when type = 'income' and wallet_id = '${wallet.id}' then amount_centavos
          when wallet_id = '${wallet.id}' then -amount_centavos
          when to_wallet_id = '${wallet.id}' then amount_centavos
          else 0 end), 0)
        from transactions
        where deleted_at is null and (wallet_id = '${wallet.id}' or to_wallet_id = '${wallet.id}')`);
      expect(wallet.balanceCentavos).toBe(wallet.openingBalanceCentavos + Number(sum));
    }
  });

  it('gives the same totals on two fresh databases', async () => {
    const other = await createTestDb();
    try {
      seedSampleMonth(t.db, MONTH, END_OF_MONTH);
      seedSampleMonth(other.db, MONTH, END_OF_MONTH);
      const { from, to } = monthRange(MONTH);
      const summary = (db: Db) => ({
        totals: totalsForRange(db, from, to),
        balances: listWalletBalances(db).map((w) => [w.name, w.balanceCentavos]),
        count: listTransactions(db).length,
      });
      expect(summary(other.db)).toEqual(summary(t.db));
    } finally {
      other.close();
    }
  });

  it('leaves no broken foreign keys', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);
    expect(rows('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('keeps transfers out of spending and income totals', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);
    const { from, to } = monthRange(MONTH);
    const expected = rows(`
      select coalesce(sum(amount_centavos), 0) from transactions
      where type = 'expense' and deleted_at is null and occurred_at >= ${from} and occurred_at < ${to}`);
    expect(totalsForRange(t.db, from, to).expenseCentavos).toBe(Number(expected[0][0]));
  });

  it('comes out as one under, one near and one over budget', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);
    const levels = listBudgetProgress(t.db, MONTH)
      .map((b) => b.level)
      .sort();
    expect(levels).toEqual(['ok', 'over', 'warning']);
  });

  it('marks exactly one bill paid for the month', () => {
    seedSampleMonth(t.db, MONTH, END_OF_MONTH);
    const bills = listBills(t.db);
    expect(bills.filter((b) => isPaidFor(b, MONTH))).toHaveLength(1);
    const paid = listTransactions(t.db).filter((x) => x.source === 'bill');
    expect(paid).toHaveLength(1);
    expect(paid[0].billId).toBe(bills.find((b) => isPaidFor(b, MONTH))!.id);
  });

  it('still gives complete budgets and a paid bill on the 1st of the month', () => {
    seedSampleMonth(t.db, MONTH, FIRST_OF_MONTH);

    const list = listTransactions(t.db);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((x) => x.occurredAt <= FIRST_OF_MONTH)).toBe(true);
    expect(list.every((x) => x.occurredAt >= monthRange(MONTH).from)).toBe(true);
    expect(
      listBudgetProgress(t.db, MONTH)
        .map((b) => b.level)
        .sort(),
    ).toEqual(['ok', 'over', 'warning']);
    expect(listBills(t.db).filter((b) => isPaidFor(b, MONTH))).toHaveLength(1);
    expect(rows('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('works on the last day of a short month', async () => {
    const feb: MonthRef = { year: 2027, month: 1 };
    const lastDay = new Date(2027, 1, 28, 23).getTime();
    seedSampleMonth(t.db, feb, lastDay);
    expect(listBills(t.db)).toHaveLength(3);
    expect(listTransactions(t.db).every((x) => x.occurredAt <= lastDay)).toBe(true);
  });

  it('writes nothing to a separate real database', async () => {
    const real = await createTestDb();
    try {
      createWallet(real.db, {
        name: 'My real wallet',
        type: 'cash',
        color: 'graphite',
        icon: 'cash-outline',
        openingBalanceCentavos: 12345,
      });

      seedDefaults(t.db);
      seedSampleMonth(t.db, MONTH, END_OF_MONTH);

      const mine = listWalletBalances(real.db);
      expect(mine).toHaveLength(1);
      expect(mine[0]).toMatchObject({ name: 'My real wallet', balanceCentavos: 12345 });
      expect(listTransactions(real.db)).toHaveLength(0);
    } finally {
      real.close();
    }
  });
});
