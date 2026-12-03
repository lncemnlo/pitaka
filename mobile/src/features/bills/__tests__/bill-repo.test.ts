/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { subscribeToChanges } from '@/db/changes';
import { bills } from '@/db/schema';
import { seedDefaults } from '@/db/seed';
import { listCategories, setCategoryArchived } from '@/features/categories/category-repo';
import { getTransaction, listTransactions } from '@/features/transactions/transaction-repo';
import {
  createWallet,
  listWalletBalances,
  setWalletArchived,
} from '@/features/wallets/wallet-repo';
import { ValidationError } from '@/lib/errors';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import {
  createBill,
  deleteBill,
  isPaidFor,
  listBills,
  markBillPaid,
  setBillActive,
  unmarkBillPaid,
  updateBill,
  type BillInput,
} from '../bill-repo';

let t: TestDb;
let cash: string;
let food: string;
let transport: string;
let salary: string;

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

function input(overrides: Partial<BillInput> = {}): BillInput {
  return {
    name: 'Electricity',
    amountCentavos: 250000,
    walletId: cash,
    categoryId: food,
    dueDay: 15,
    remindDaysBefore: 1,
    ...overrides,
  };
}

function fieldErrorsOf(fn: () => unknown): Record<string, string> {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    return (error as ValidationError).fieldErrors;
  }
  throw new Error('Expected a ValidationError');
}

describe('createBill', () => {
  it('creates an active, unpaid bill and trims the name', () => {
    const bill = createBill(t.db, input({ name: '  Electricity  ' }));
    expect(bill).toMatchObject({
      name: 'Electricity',
      amountCentavos: 250000,
      walletId: cash,
      categoryId: food,
      dueDay: 15,
      remindDaysBefore: 1,
      lastPaidMonth: null,
      active: true,
      deletedAt: null,
    });
    expect(listBills(t.db)).toEqual([bill]);
  });

  it('accepts the boundary values', () => {
    expect(() => {
      createBill(t.db, input({ name: 'a'.repeat(60), amountCentavos: 1, dueDay: 1 }));
      createBill(t.db, input({ amountCentavos: 1_000_000_000, dueDay: 31, remindDaysBefore: 0 }));
      createBill(t.db, input({ remindDaysBefore: 7 }));
    }).not.toThrow();
  });

  it.each([
    ['blank name', { name: '   ' }, 'name'],
    ['name over 60 characters', { name: 'a'.repeat(61) }, 'name'],
    ['amount 0', { amountCentavos: 0 }, 'amountCentavos'],
    ['amount over the max', { amountCentavos: 1_000_000_001 }, 'amountCentavos'],
    ['fractional amount', { amountCentavos: 100.5 }, 'amountCentavos'],
    ['due day 0', { dueDay: 0 }, 'dueDay'],
    ['due day 32', { dueDay: 32 }, 'dueDay'],
    ['remind days 8', { remindDaysBefore: 8 }, 'remindDaysBefore'],
    ['remind days -1', { remindDaysBefore: -1 }, 'remindDaysBefore'],
  ] as const)('rejects %s', (_label, overrides, field) => {
    const errors = fieldErrorsOf(() => createBill(t.db, input(overrides)));
    expect(Object.keys(errors)).toEqual([field]);
    expect(errors[field]).toBeTruthy();
    expect(listBills(t.db, { includeInactive: true })).toEqual([]);
  });

  it('gives a specific message for a blank name and a zero amount', () => {
    const errors = fieldErrorsOf(() => createBill(t.db, input({ name: ' ', amountCentavos: 0 })));
    expect(errors).toEqual({ name: 'Enter a bill name', amountCentavos: 'Enter an amount' });
  });

  it('refuses an archived wallet', () => {
    const other = createWallet(t.db, {
      name: 'GCash',
      type: 'ewallet',
      color: 'graphite',
      icon: 'cash-outline',
      openingBalanceCentavos: 0,
    });
    setWalletArchived(t.db, other.id, true);
    const errors = fieldErrorsOf(() => createBill(t.db, input({ walletId: other.id })));
    expect(errors).toHaveProperty('walletId');
  });

  it('refuses an unknown wallet', () => {
    const errors = fieldErrorsOf(() => createBill(t.db, input({ walletId: 'nope' })));
    expect(errors).toHaveProperty('walletId');
  });

  it('refuses an income category', () => {
    const errors = fieldErrorsOf(() => createBill(t.db, input({ categoryId: salary })));
    expect(errors).toHaveProperty('categoryId');
  });

  it('refuses an archived category', () => {
    setCategoryArchived(t.db, transport, true);
    const errors = fieldErrorsOf(() => createBill(t.db, input({ categoryId: transport })));
    expect(errors).toHaveProperty('categoryId');
  });
});

describe('updateBill', () => {
  it('changes the details, keeps lastPaidMonth and bumps updatedAt', () => {
    const bill = createBill(t.db, input());
    t.db
      .update(bills)
      .set({ lastPaidMonth: '2026-11', updatedAt: 1 })
      .where(eq(bills.id, bill.id))
      .run();

    updateBill(t.db, bill.id, input({ name: 'Power', amountCentavos: 300000, dueDay: 5 }));

    const [updated] = listBills(t.db);
    expect(updated).toMatchObject({
      name: 'Power',
      amountCentavos: 300000,
      dueDay: 5,
      lastPaidMonth: '2026-11',
    });
    expect(updated.updatedAt).toBeGreaterThan(1);
  });

  it('validates input and references', () => {
    const bill = createBill(t.db, input());
    expect(fieldErrorsOf(() => updateBill(t.db, bill.id, input({ dueDay: 32 })))).toHaveProperty(
      'dueDay',
    );
    expect(
      fieldErrorsOf(() => updateBill(t.db, bill.id, input({ categoryId: salary }))),
    ).toHaveProperty('categoryId');
    expect(listBills(t.db)[0].dueDay).toBe(15);
  });

  it('throws for a bill that does not exist or was deleted', () => {
    expect(() => updateBill(t.db, 'nope', input())).toThrow('Bill not found');
    const bill = createBill(t.db, input());
    deleteBill(t.db, bill.id);
    expect(() => updateBill(t.db, bill.id, input())).toThrow('Bill not found');
  });
});

describe('setBillActive and deleteBill', () => {
  it('deactivates and reactivates a bill', () => {
    const bill = createBill(t.db, input());
    setBillActive(t.db, bill.id, false);
    expect(listBills(t.db)).toEqual([]);
    expect(listBills(t.db, { includeInactive: true })).toHaveLength(1);
    setBillActive(t.db, bill.id, true);
    expect(listBills(t.db)).toHaveLength(1);
  });

  it('soft-deletes: sets deletedAt, hides the row, keeps it in the table', () => {
    const bill = createBill(t.db, input());
    deleteBill(t.db, bill.id);
    expect(listBills(t.db, { includeInactive: true })).toEqual([]);
    const row = t.db.select().from(bills).where(eq(bills.id, bill.id)).get();
    expect(row?.deletedAt).toEqual(expect.any(Number));
  });

  it('throws for an unknown bill', () => {
    expect(() => setBillActive(t.db, 'nope', false)).toThrow('Bill not found');
    expect(() => deleteBill(t.db, 'nope')).toThrow('Bill not found');
  });
});

describe('listBills', () => {
  it('orders by due day, then name', () => {
    createBill(t.db, input({ name: 'Water', dueDay: 20 }));
    createBill(t.db, input({ name: 'Rent', dueDay: 1 }));
    createBill(t.db, input({ name: 'Internet', dueDay: 20 }));
    createBill(t.db, input({ name: 'Phone', dueDay: 5 }));
    expect(listBills(t.db).map((b) => b.name)).toEqual(['Rent', 'Phone', 'Internet', 'Water']);
  });

  it('hides inactive bills unless includeInactive is set', () => {
    const rent = createBill(t.db, input({ name: 'Rent', dueDay: 1 }));
    createBill(t.db, input({ name: 'Water', dueDay: 2 }));
    setBillActive(t.db, rent.id, false);
    expect(listBills(t.db).map((b) => b.name)).toEqual(['Water']);
    expect(listBills(t.db, { includeInactive: true }).map((b) => b.name)).toEqual([
      'Rent',
      'Water',
    ]);
  });
});

describe('markBillPaid', () => {
  const nov = { year: 2026, month: 10 };

  function transactionCount() {
    return listTransactions(t.db).length;
  }
  function paidMonth(id: string) {
    return listBills(t.db, { includeInactive: true }).find((b) => b.id === id)?.lastPaidMonth;
  }
  function balance() {
    return listWalletBalances(t.db).find((w) => w.id === cash)!.balanceCentavos;
  }

  it('creates the expense from the bill and marks the month paid', () => {
    const bill = createBill(t.db, input());
    const tx = markBillPaid(t.db, bill.id, nov);
    expect(tx).toMatchObject({
      type: 'expense',
      amountCentavos: 250000,
      walletId: cash,
      categoryId: food,
      note: 'Electricity',
      source: 'bill',
      billId: bill.id,
      deletedAt: null,
    });
    expect(getTransaction(t.db, tx.id)).toEqual(tx);
    const [saved] = listBills(t.db);
    expect(saved.lastPaidMonth).toBe('2026-11');
    expect(isPaidFor(saved, nov)).toBe(true);
    expect(isPaidFor(saved, { year: 2026, month: 9 })).toBe(false);
    expect(isPaidFor(saved, { year: 2026, month: 11 })).toBe(false);
    expect(isPaidFor(saved, { year: 2025, month: 10 })).toBe(false);
  });

  it('lets overrides win', () => {
    const other = createWallet(t.db, {
      name: 'GCash',
      type: 'ewallet',
      color: 'graphite',
      icon: 'cash-outline',
      openingBalanceCentavos: 0,
    });
    const bill = createBill(t.db, input());
    const tx = markBillPaid(t.db, bill.id, nov, {
      amountCentavos: 123456,
      walletId: other.id,
      categoryId: transport,
      note: 'Partial',
      occurredAt: 1_700_000_000_000,
    });
    expect(tx).toMatchObject({
      amountCentavos: 123456,
      walletId: other.id,
      categoryId: transport,
      note: 'Partial',
      occurredAt: 1_700_000_000_000,
      source: 'bill',
      billId: bill.id,
    });
  });

  it('refuses the same month twice, then allows the next month', () => {
    const bill = createBill(t.db, input());
    markBillPaid(t.db, bill.id, nov);
    expect(() => markBillPaid(t.db, bill.id, nov)).toThrow(ValidationError);
    expect(transactionCount()).toBe(1);
    expect(() => markBillPaid(t.db, bill.id, { year: 2026, month: 11 })).not.toThrow();
    expect(transactionCount()).toBe(2);
    expect(paidMonth(bill.id)).toBe('2026-12');
  });

  it('refuses an inactive or deleted bill', () => {
    const inactive = createBill(t.db, input());
    setBillActive(t.db, inactive.id, false);
    expect(() => markBillPaid(t.db, inactive.id, nov)).toThrow(ValidationError);

    const deleted = createBill(t.db, input({ name: 'Water' }));
    deleteBill(t.db, deleted.id);
    expect(() => markBillPaid(t.db, deleted.id, nov)).toThrow('Bill not found');
    expect(transactionCount()).toBe(0);
  });

  it('leaves nothing behind when an override fails validation', () => {
    const archived = createWallet(t.db, {
      name: 'Old',
      type: 'cash',
      color: 'graphite',
      icon: 'cash-outline',
      openingBalanceCentavos: 0,
    });
    setWalletArchived(t.db, archived.id, true);
    const bill = createBill(t.db, input());
    const events: string[] = [];
    const unsubscribe = subscribeToChanges((tables) => events.push(...tables));

    for (const overrides of [
      { walletId: archived.id },
      { amountCentavos: 0 },
      { categoryId: salary },
    ]) {
      expect(() => markBillPaid(t.db, bill.id, nov, overrides)).toThrow(ValidationError);
      expect(transactionCount()).toBe(0);
      expect(paidMonth(bill.id)).toBeNull();
    }
    unsubscribe();
    expect(events).toEqual([]);
  });

  it('lowers the wallet balance by the amount', () => {
    const bill = createBill(t.db, input());
    const before = balance();
    markBillPaid(t.db, bill.id, nov);
    expect(balance()).toBe(before - 250000);
  });

  it('emits transactions and bills changes', () => {
    const bill = createBill(t.db, input());
    const events: string[] = [];
    const unsubscribe = subscribeToChanges((tables) => events.push(...tables));
    markBillPaid(t.db, bill.id, nov);
    unsubscribe();
    expect(events.sort()).toEqual(['bills', 'transactions']);
  });
});

describe('unmarkBillPaid', () => {
  it('clears the paid month and keeps the expense', () => {
    const bill = createBill(t.db, input());
    const month = { year: 2026, month: 10 };
    const tx = markBillPaid(t.db, bill.id, month);
    unmarkBillPaid(t.db, bill.id);
    expect(listBills(t.db)[0].lastPaidMonth).toBeNull();
    expect(getTransaction(t.db, tx.id)).toBeDefined();
  });

  it('throws for an unknown bill', () => {
    expect(() => unmarkBillPaid(t.db, 'nope')).toThrow('Bill not found');
  });
});

describe('isPaidFor', () => {
  it('compares lastPaidMonth to the month, where month is 0-11', () => {
    const bill = createBill(t.db, input());
    expect(isPaidFor(bill, { year: 2026, month: 10 })).toBe(false);

    const paid = { ...bill, lastPaidMonth: '2026-11' };
    expect(isPaidFor(paid, { year: 2026, month: 10 })).toBe(true); // November
    expect(isPaidFor(paid, { year: 2026, month: 11 })).toBe(false); // December
    expect(isPaidFor(paid, { year: 2025, month: 10 })).toBe(false);
  });

  it('pads single-digit months', () => {
    const paid = { lastPaidMonth: '2026-01' };
    expect(isPaidFor(paid, { year: 2026, month: 0 })).toBe(true);
    expect(isPaidFor(paid, { year: 2026, month: 1 })).toBe(false);
  });
});
