/**
 * @jest-environment node
 *
 * Proves the database itself enforces the money rules (docs/SPEC.md FR-01 to FR-04),
 * not just the UI.
 */
import { createTestDb, type TestDb } from '@/test-utils/test-db';

let t: TestDb;

const now = 1_764_460_800_000;

function insertWallet(id: string, opening = 0) {
  t.raw.run(
    `insert into wallets (id, name, type, color, icon, opening_balance_centavos, created_at, updated_at)
     values (?, ?, 'cash', 'graphite', 'cash-outline', ?, ?, ?)`,
    [id, `Wallet ${id}`, opening, now, now],
  );
}

function insertCategory(id: string, kind = 'expense', name = `Cat ${id}`) {
  t.raw.run(
    `insert into categories (id, name, kind, icon, created_at, updated_at)
     values (?, ?, ?, 'fast-food-outline', ?, ?)`,
    [id, name, kind, now, now],
  );
}

function insertTransaction(values: {
  type: string;
  amount: number;
  wallet: string;
  toWallet?: string | null;
  category?: string | null;
}) {
  t.raw.run(
    `insert into transactions (id, type, amount_centavos, wallet_id, to_wallet_id, category_id, occurred_at, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `tx-${Math.random()}`,
      values.type,
      values.amount,
      values.wallet,
      values.toWallet ?? null,
      values.category ?? null,
      now,
      now,
      now,
    ],
  );
}

beforeEach(async () => {
  t = await createTestDb();
  insertWallet('w1');
  insertWallet('w2');
  insertCategory('c1');
});

afterEach(() => t.close());

describe('transactions table constraints', () => {
  it('accepts a valid expense, income and transfer', () => {
    expect(() => {
      insertTransaction({ type: 'expense', amount: 18900, wallet: 'w1', category: 'c1' });
      insertTransaction({ type: 'income', amount: 600000, wallet: 'w1', category: 'c1' });
      insertTransaction({ type: 'transfer', amount: 50000, wallet: 'w1', toWallet: 'w2' });
    }).not.toThrow();
  });

  it.each([0, -100, 1_000_000_001])('rejects an amount of %i centavos', (amount) => {
    expect(() =>
      insertTransaction({ type: 'expense', amount, wallet: 'w1', category: 'c1' }),
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects an expense without a category', () => {
    expect(() => insertTransaction({ type: 'expense', amount: 100, wallet: 'w1' })).toThrow(
      /CHECK constraint failed/,
    );
  });

  it('rejects a transfer with a category', () => {
    expect(() =>
      insertTransaction({
        type: 'transfer',
        amount: 100,
        wallet: 'w1',
        toWallet: 'w2',
        category: 'c1',
      }),
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects a transfer to the same wallet', () => {
    expect(() =>
      insertTransaction({ type: 'transfer', amount: 100, wallet: 'w1', toWallet: 'w1' }),
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects a transaction on a wallet that does not exist', () => {
    expect(() =>
      insertTransaction({ type: 'expense', amount: 100, wallet: 'nope', category: 'c1' }),
    ).toThrow(/FOREIGN KEY constraint failed/);
  });
});

describe('bills table constraints', () => {
  function insertBill(
    overrides: Partial<{
      name: string;
      amount: number;
      wallet: string;
      dueDay: number;
      remindDays: number;
      lastPaidMonth: string | null;
    }> = {},
  ) {
    const v = {
      name: 'Electricity',
      amount: 250000,
      wallet: 'w1',
      dueDay: 15,
      remindDays: 1,
      lastPaidMonth: null,
      ...overrides,
    };
    t.raw.run(
      `insert into bills (id, name, amount_centavos, wallet_id, category_id, due_day, remind_days_before, last_paid_month, created_at, updated_at)
       values (?, ?, ?, ?, 'c1', ?, ?, ?, ?, ?)`,
      [
        `b-${Math.random()}`,
        v.name,
        v.amount,
        v.wallet,
        v.dueDay,
        v.remindDays,
        v.lastPaidMonth,
        now,
        now,
      ],
    );
  }

  it('accepts a valid bill, and a paid month', () => {
    expect(() => {
      insertBill();
      insertBill({ lastPaidMonth: '2026-11' });
    }).not.toThrow();
  });

  it('defaults to active with one day of notice', () => {
    insertBill();
    const [row] = t.raw.exec('select active, remind_days_before from bills')[0].values;
    expect(row).toEqual([1, 1]);
  });

  it.each([0, -1, 1_000_000_001])('rejects an amount of %i centavos', (amount) => {
    expect(() => insertBill({ amount })).toThrow(/CHECK constraint failed/);
  });

  it.each([0, 32])('rejects a due day of %i', (dueDay) => {
    expect(() => insertBill({ dueDay })).toThrow(/CHECK constraint failed/);
  });

  it.each([-1, 8])('rejects %i days of notice', (remindDays) => {
    expect(() => insertBill({ remindDays })).toThrow(/CHECK constraint failed/);
  });

  it.each(['2026-1', '26-11', 'November', '2026/11', ''])(
    'rejects last_paid_month %p',
    (lastPaidMonth) => {
      expect(() => insertBill({ lastPaidMonth })).toThrow(/CHECK constraint failed/);
    },
  );

  it('rejects an empty name and a name over 60 characters', () => {
    expect(() => insertBill({ name: '' })).toThrow(/CHECK constraint failed/);
    expect(() => insertBill({ name: 'a'.repeat(61) })).toThrow(/CHECK constraint failed/);
  });

  it('rejects a bill on a wallet that does not exist', () => {
    expect(() => insertBill({ wallet: 'nope' })).toThrow(/FOREIGN KEY constraint failed/);
  });
});

describe('wallets and categories constraints', () => {
  it('rejects a blank wallet name', () => {
    expect(() =>
      t.raw.run(
        `insert into wallets (id, name, type, color, icon, created_at, updated_at)
         values ('w3', '   ', 'cash', 'graphite', 'cash-outline', ?, ?)`,
        [now, now],
      ),
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects a negative opening balance', () => {
    expect(() => insertWallet('w3', -1)).toThrow(/CHECK constraint failed/);
  });

  it('rejects two active categories with the same name and kind, ignoring case', () => {
    insertCategory('c2', 'expense', 'Food');
    expect(() => insertCategory('c3', 'expense', 'food')).toThrow(/UNIQUE constraint failed/);
  });

  it('allows the same category name for expense and income', () => {
    insertCategory('c2', 'expense', 'Gifts');
    expect(() => insertCategory('c3', 'income', 'Gifts')).not.toThrow();
  });
});
