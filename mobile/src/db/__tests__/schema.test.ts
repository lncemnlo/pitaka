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
