/**
 * @jest-environment node
 *
 * Proves the database itself enforces the money rules (docs/SPEC.md FR-01 to FR-04),
 * not just the UI.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs from 'sql.js';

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

function insertTypedWallet(id: string, type: string, opening: number, limit: number | null = null) {
  t.raw.run(
    `insert into wallets (id, name, type, color, icon, opening_balance_centavos, credit_limit_centavos, created_at, updated_at)
     values (?, ?, ?, 'graphite', 'cash-outline', ?, ?, ?, ?)`,
    [id, `Wallet ${id}`, type, opening, limit, now, now],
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

  it('rejects an unknown wallet type', () => {
    expect(() => insertTypedWallet('w3', 'prepaid', 0)).toThrow(/CHECK constraint failed/);
  });

  it('accepts a credit card owing money, with or without a limit', () => {
    expect(() => {
      insertTypedWallet('c1', 'credit', -500000);
      insertTypedWallet('c2', 'credit', 0, 2000000);
    }).not.toThrow();
  });

  it('rejects a credit card with a positive opening balance', () => {
    expect(() => insertTypedWallet('c1', 'credit', 100)).toThrow(/CHECK constraint failed/);
  });

  it('rejects a negative opening balance on a non-credit wallet', () => {
    expect(() => insertTypedWallet('w3', 'bank', -100)).toThrow(/CHECK constraint failed/);
  });

  it('rejects a credit limit on a non-credit wallet', () => {
    expect(() => insertTypedWallet('w3', 'bank', 0, 100000)).toThrow(/CHECK constraint failed/);
  });

  it.each([0, -1, 1_000_000_001])('rejects a credit limit of %i centavos', (limit) => {
    expect(() => insertTypedWallet('c1', 'credit', 0, limit)).toThrow(/CHECK constraint failed/);
  });

  function insertCardFields(type: string, network: string | null, last4: string | null) {
    t.raw.run(
      `insert into wallets (id, name, type, color, icon, card_network, last4, created_at, updated_at)
       values (?, 'Card', ?, 'graphite', 'card-outline', ?, ?, ?, ?)`,
      [`x${Math.random()}`, type, network, last4, now, now],
    );
  }

  it('accepts a preset id, network and last 4 on bank and credit wallets', () => {
    expect(() => {
      insertCardFields('bank', 'visa', '0123');
      insertCardFields('credit', 'amex', '9999');
      insertCardFields('credit', null, null);
      t.raw.run(
        `insert into wallets (id, name, type, color, icon, preset_id, created_at, updated_at)
         values ('g', 'GCash', 'ewallet', 'brand', 'phone-portrait-outline', 'gcash', ?, ?)`,
        [now, now],
      );
    }).not.toThrow();
  });

  it.each(['visa', 'mastercard', 'jcb', 'amex'])('accepts the %s network', (network) => {
    expect(() => insertCardFields('bank', network, null)).not.toThrow();
  });

  it('rejects an unknown card network', () => {
    expect(() => insertCardFields('bank', 'diners', null)).toThrow(/CHECK constraint failed/);
  });

  it.each(['cash', 'ewallet', 'other'])('rejects a card network on a %s wallet', (type) => {
    expect(() => insertCardFields(type, 'visa', null)).toThrow(/CHECK constraint failed/);
  });

  it.each(['123', '12345', '12a4', '12 4', '', '١٢٣٤'])('rejects last 4 of "%s"', (last4) => {
    expect(() => insertCardFields('bank', null, last4)).toThrow(/CHECK constraint failed/);
  });

  it.each(['cash', 'ewallet', 'other'])('rejects last 4 on a %s wallet', (type) => {
    expect(() => insertCardFields(type, null, '1234')).toThrow(/CHECK constraint failed/);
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

describe('migration 0003 (credit cards)', () => {
  const dir = join(__dirname, '..', '..', '..', 'drizzle');
  const statementsOf = (file: string) =>
    readFileSync(join(dir, file), 'utf8')
      .split('--> statement-breakpoint')
      .filter((s) => s.trim());

  const WALLET_COLUMNS =
    'id, name, type, color, icon, opening_balance_centavos, archived, sort_order, created_at, updated_at, deleted_at';
  const BALANCES = `select w.id, w.opening_balance_centavos + coalesce(sum(case
      when x.type = 'income' and x.wallet_id = w.id then x.amount_centavos
      when x.wallet_id = w.id then -x.amount_centavos
      when x.to_wallet_id = w.id then x.amount_centavos
      else 0 end), 0) as balance
    from wallets w
    left join transactions x on (x.wallet_id = w.id or x.to_wallet_id = w.id) and x.deleted_at is null
    group by w.id order by w.id`;
  const SNAPSHOT_QUERIES = [
    `select ${WALLET_COLUMNS} from wallets order by id`,
    'select * from transactions order by id',
    'select * from bills order by id',
    BALANCES,
  ];

  it('keeps wallets, transactions, transfers and bills, and the foreign keys', async () => {
    const SQL = await initSqlJs();
    const raw = new SQL.Database();
    raw.run('PRAGMA foreign_keys = ON;');
    for (const file of ['0000_init.sql', '0001_budgets.sql', '0002_bills.sql']) {
      for (const statement of statementsOf(file)) {
        raw.run(statement);
      }
    }

    raw.run(
      `insert into wallets (id, name, type, color, icon, opening_balance_centavos, created_at, updated_at)
       values ('w1', 'Cash', 'cash', 'graphite', 'cash-outline', 234000, ${now}, ${now}),
              ('w2', 'GCash', 'ewallet', 'midnight', 'phone-portrait-outline', 5000, ${now}, ${now})`,
    );
    raw.run(
      `insert into categories (id, name, kind, icon, created_at, updated_at)
       values ('c1', 'Food', 'expense', 'fast-food-outline', ${now}, ${now})`,
    );
    raw.run(
      `insert into transactions (id, type, amount_centavos, wallet_id, to_wallet_id, category_id, occurred_at, created_at, updated_at)
       values ('t1', 'expense', 18900, 'w1', null, 'c1', ${now}, ${now}, ${now}),
              ('t2', 'transfer', 50000, 'w1', 'w2', null, ${now}, ${now}, ${now})`,
    );
    raw.run(
      `insert into bills (id, name, amount_centavos, wallet_id, category_id, due_day, created_at, updated_at)
       values ('b1', 'Electricity', 250000, 'w2', 'c1', 15, ${now}, ${now})`,
    );

    const before = SNAPSHOT_QUERIES.map((q) => raw.exec(q)[0].values);
    expect(before[3]).toEqual([
      ['w1', 234000 - 18900 - 50000],
      ['w2', 5000 + 50000],
    ]);

    // Apply 0003 the way the app does: every statement inside one transaction.
    raw.run('BEGIN');
    for (const statement of statementsOf('0003_credit_cards.sql')) {
      raw.run(statement);
    }
    raw.run('COMMIT');

    const after = SNAPSHOT_QUERIES.map((q) => raw.exec(q)[0].values);
    expect(after).toEqual(before);
    expect(
      raw.exec('select credit_limit_centavos, preset_id, card_network, last4 from wallets')[0]
        .values,
    ).toEqual([
      [null, null, null, null],
      [null, null, null, null],
    ]);
    expect(raw.exec('PRAGMA foreign_key_check')).toEqual([]);
    expect(raw.exec('PRAGMA integrity_check')[0].values).toEqual([['ok']]);
    expect(raw.exec("select name from sqlite_master where name = 'wallets_scratch'")).toEqual([]);

    // The child tables still point at the rebuilt wallets table.
    expect(() =>
      raw.run(
        `insert into transactions (id, type, amount_centavos, wallet_id, category_id, occurred_at, created_at, updated_at)
         values ('t3', 'expense', 100, 'missing', 'c1', ${now}, ${now}, ${now})`,
      ),
    ).toThrow(/FOREIGN KEY constraint failed/);
    expect(() =>
      raw.run(
        `insert into wallets (id, name, type, color, icon, opening_balance_centavos, credit_limit_centavos, created_at, updated_at)
         values ('c9', 'Card', 'credit', 'wine', 'card-outline', -100000, 500000, ${now}, ${now})`,
      ),
    ).not.toThrow();
    raw.close();
  });
});
