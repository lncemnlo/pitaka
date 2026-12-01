/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { listCategories, setCategoryArchived } from '@/features/categories/category-repo';
import { createTransaction, deleteTransaction } from '@/features/transactions/transaction-repo';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { ValidationError } from '@/lib/errors';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import {
  budgetLevel,
  checkBudgetAlert,
  getBudget,
  listBudgetProgress,
  removeBudget,
  setBudget,
  sumBudgets,
} from '../budget-repo';

let t: TestDb;
let cash: string;
let food: string;
let transport: string;
let salary: string;

const NOV = { year: 2026, month: 10 };
const day = (d: number, month = 10) => new Date(2026, month, d, 12).getTime();

function spend(amount: number, categoryId = food, occurredAt = day(10)) {
  return createTransaction(t.db, {
    type: 'expense',
    amountCentavos: amount,
    walletId: cash,
    categoryId,
    occurredAt,
  });
}

beforeEach(async () => {
  t = await createTestDb();
  seedDefaults(t.db);
  cash = listWalletBalances(t.db)[0].id;
  const expense = listCategories(t.db, 'expense');
  food = expense.find((c) => c.name === 'Food')!.id;
  transport = expense.find((c) => c.name === 'Transport')!.id;
  salary = listCategories(t.db, 'income').find((c) => c.name === 'Salary')!.id;
});

afterEach(() => t.close());

describe('budgetLevel', () => {
  it('turns warning at 80% and over at 100%', () => {
    expect(budgetLevel(0, 1000)).toBe('ok');
    expect(budgetLevel(799, 1000)).toBe('ok');
    expect(budgetLevel(800, 1000)).toBe('warning');
    expect(budgetLevel(999, 1000)).toBe('warning');
    expect(budgetLevel(1000, 1000)).toBe('over');
    expect(budgetLevel(1500, 1000)).toBe('over');
  });
});

describe('setBudget', () => {
  it('creates one budget per category and updates it in place', () => {
    const first = setBudget(t.db, { categoryId: food, amountCentavos: 500000 });
    const second = setBudget(t.db, { categoryId: food, amountCentavos: 600000 });
    expect(second.id).toBe(first.id);
    expect(getBudget(t.db, food)?.amountCentavos).toBe(600000);
  });

  it('rejects empty amounts, income categories and hidden categories', () => {
    expect(() => setBudget(t.db, { categoryId: food, amountCentavos: 0 })).toThrow(
      'Enter a budget amount',
    );
    expect(() => setBudget(t.db, { categoryId: salary, amountCentavos: 100 })).toThrow(
      ValidationError,
    );
    setCategoryArchived(t.db, transport, true);
    expect(() => setBudget(t.db, { categoryId: transport, amountCentavos: 100 })).toThrow(
      ValidationError,
    );
  });

  it('can be removed and set again', () => {
    setBudget(t.db, { categoryId: food, amountCentavos: 500000 });
    removeBudget(t.db, food);
    expect(getBudget(t.db, food)).toBeUndefined();
    expect(setBudget(t.db, { categoryId: food, amountCentavos: 1000 }).amountCentavos).toBe(1000);
  });
});

describe('listBudgetProgress', () => {
  it('counts only that month’s expenses in the category', () => {
    setBudget(t.db, { categoryId: food, amountCentavos: 500000 });
    setBudget(t.db, { categoryId: transport, amountCentavos: 200000 });
    spend(18900);
    spend(400000);
    spend(100000, food, day(5, 9)); // October: not counted
    spend(5000, transport);
    const deleted = spend(99900);
    deleteTransaction(t.db, deleted.id);

    const progress = listBudgetProgress(t.db, NOV);
    expect(progress.map((p) => [p.name, p.spentCentavos, p.leftCentavos, p.level])).toEqual([
      ['Food', 418900, 81100, 'warning'],
      ['Transport', 5000, 195000, 'ok'],
    ]);
    expect(sumBudgets(progress)).toEqual({
      budgetCentavos: 700000,
      spentCentavos: 423900,
      leftCentavos: 276100,
    });
  });

  it('shows a negative amount left when over budget, and hides hidden categories', () => {
    setBudget(t.db, { categoryId: food, amountCentavos: 10000 });
    setBudget(t.db, { categoryId: transport, amountCentavos: 10000 });
    spend(12000);
    setCategoryArchived(t.db, transport, true);
    const progress = listBudgetProgress(t.db, NOV);
    expect(progress).toHaveLength(1);
    expect(progress[0]).toMatchObject({ leftCentavos: -2000, level: 'over' });
  });
});

describe('checkBudgetAlert', () => {
  beforeEach(() => {
    setBudget(t.db, { categoryId: food, amountCentavos: 100000 });
  });

  it('fires at 80% and again at 100%, once each per month', () => {
    spend(50000);
    expect(checkBudgetAlert(t.db, food, day(10))).toBeNull();

    spend(30000);
    expect(checkBudgetAlert(t.db, food, day(10))).toMatchObject({
      threshold: 80,
      categoryName: 'Food',
      spentCentavos: 80000,
    });
    spend(1000);
    expect(checkBudgetAlert(t.db, food, day(10))).toBeNull();

    spend(19000);
    expect(checkBudgetAlert(t.db, food, day(10))?.threshold).toBe(100);
    spend(1000);
    expect(checkBudgetAlert(t.db, food, day(10))).toBeNull();
  });

  it('goes straight to 100% and does not also send 80%', () => {
    spend(150000);
    expect(checkBudgetAlert(t.db, food, day(10))?.threshold).toBe(100);
    expect(checkBudgetAlert(t.db, food, day(10))).toBeNull();
  });

  it('tracks each month separately', () => {
    spend(90000);
    expect(checkBudgetAlert(t.db, food, day(10))?.threshold).toBe(80);
    spend(90000, food, day(3, 11));
    expect(checkBudgetAlert(t.db, food, day(3, 11))?.threshold).toBe(80);
  });

  it('ignores categories without a budget and transfers', () => {
    spend(999999, transport);
    expect(checkBudgetAlert(t.db, transport, day(10))).toBeNull();
    expect(checkBudgetAlert(t.db, null, day(10))).toBeNull();
  });
});
