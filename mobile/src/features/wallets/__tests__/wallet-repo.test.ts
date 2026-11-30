/**
 * @jest-environment node
 */
import { subscribeToChanges } from '@/db/changes';
import { RuleError, ValidationError } from '@/lib/errors';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import {
  countWalletTransactions,
  createWallet,
  deleteWallet,
  listWalletBalances,
  setWalletArchived,
  totalBalance,
  updateWallet,
  type WalletInput,
} from '../wallet-repo';

let t: TestDb;

const cash: WalletInput = {
  name: 'Cash',
  type: 'cash',
  color: 'graphite',
  icon: 'cash-outline',
  openingBalanceCentavos: 234000,
};
const gcash: WalletInput = {
  name: 'GCash',
  type: 'ewallet',
  color: 'midnight',
  icon: 'phone-portrait-outline',
  openingBalanceCentavos: 0,
};

let txCounter = 0;
function addTx(type: string, amount: number, wallet: string, toWallet?: string, deleted = false) {
  t.raw.run(
    `insert into categories (id, name, kind, icon, created_at, updated_at)
     values ('cat', 'Food', 'expense', 'fast-food-outline', 0, 0) on conflict do nothing`,
  );
  t.raw.run(
    `insert into transactions (id, type, amount_centavos, wallet_id, to_wallet_id, category_id, occurred_at, created_at, updated_at, deleted_at)
     values (?, ?, ?, ?, ?, ?, 0, 0, 0, ?)`,
    [
      `tx${txCounter++}`,
      type,
      amount,
      wallet,
      toWallet ?? null,
      type === 'transfer' ? null : 'cat',
      deleted ? 1 : null,
    ],
  );
}

beforeEach(async () => {
  t = await createTestDb();
});
afterEach(() => t.close());

describe('createWallet', () => {
  it('creates a wallet with trimmed name and increasing sort order', () => {
    const a = createWallet(t.db, { ...cash, name: '  Cash  ' });
    const b = createWallet(t.db, gcash);
    expect(a.name).toBe('Cash');
    expect(b.sortOrder).toBe(a.sortOrder + 1);
    expect(listWalletBalances(t.db).map((w) => w.name)).toEqual(['Cash', 'GCash']);
  });

  it('rejects invalid input with field messages', () => {
    expect.assertions(3);
    try {
      createWallet(t.db, { ...cash, name: '', openingBalanceCentavos: -1 });
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).fieldErrors.name).toBe('Enter a wallet name');
      expect((e as ValidationError).fieldErrors.openingBalanceCentavos).toMatch(/negative/);
    }
  });

  it('rejects colours and icons outside the allowed lists', () => {
    expect(() => createWallet(t.db, { ...cash, color: 'neon' as never })).toThrow(ValidationError);
    expect(() => createWallet(t.db, { ...cash, icon: 'skull' as never })).toThrow(ValidationError);
  });

  it('announces the change so screens refresh', () => {
    const seen: string[] = [];
    const stop = subscribeToChanges((tables) => seen.push(...tables));
    createWallet(t.db, cash);
    stop();
    expect(seen).toEqual(['wallets']);
  });
});

describe('balances (computed, never stored)', () => {
  it('starts at the opening balance', () => {
    const w = createWallet(t.db, cash);
    expect(listWalletBalances(t.db).find((x) => x.id === w.id)?.balanceCentavos).toBe(234000);
  });

  it('adds income, subtracts expenses, and moves transfers between wallets', () => {
    const c = createWallet(t.db, cash);
    const g = createWallet(t.db, gcash);
    addTx('income', 600000, c.id); // +6,000
    addTx('expense', 18900, c.id); // −189
    addTx('transfer', 50000, c.id, g.id); // cash → gcash 500
    addTx('expense', 2600, g.id); // −26 from gcash

    const balances = Object.fromEntries(
      listWalletBalances(t.db).map((w) => [w.name, w.balanceCentavos]),
    );
    expect(balances).toEqual({
      Cash: 234000 + 600000 - 18900 - 50000,
      GCash: 50000 - 2600,
    });
  });

  it('ignores deleted transactions', () => {
    const c = createWallet(t.db, cash);
    addTx('expense', 10000, c.id, undefined, true);
    expect(listWalletBalances(t.db)[0].balanceCentavos).toBe(234000);
  });

  it('transfers do not change the total balance', () => {
    const c = createWallet(t.db, cash);
    const g = createWallet(t.db, gcash);
    const before = totalBalance(listWalletBalances(t.db));
    addTx('transfer', 50000, c.id, g.id);
    expect(totalBalance(listWalletBalances(t.db))).toBe(before);
  });

  it('leaves archived wallets out of the total', () => {
    const c = createWallet(t.db, cash);
    createWallet(t.db, { ...gcash, openingBalanceCentavos: 100 });
    setWalletArchived(t.db, c.id, true);
    expect(totalBalance(listWalletBalances(t.db))).toBe(100);
  });
});

describe('archive and delete rules', () => {
  it('will not archive the only active wallet', () => {
    const c = createWallet(t.db, cash);
    expect(() => setWalletArchived(t.db, c.id, true)).toThrow(RuleError);
  });

  it('archives and restores when another wallet is active', () => {
    const c = createWallet(t.db, cash);
    createWallet(t.db, gcash);
    setWalletArchived(t.db, c.id, true);
    expect(listWalletBalances(t.db).find((w) => w.id === c.id)?.archived).toBe(true);
    setWalletArchived(t.db, c.id, false);
    expect(listWalletBalances(t.db).find((w) => w.id === c.id)?.archived).toBe(false);
  });

  it('will not delete a wallet with transactions (archive instead)', () => {
    const c = createWallet(t.db, cash);
    createWallet(t.db, gcash);
    addTx('expense', 100, c.id);
    expect(countWalletTransactions(t.db, c.id)).toBe(1);
    expect(() => deleteWallet(t.db, c.id)).toThrow(/Archive it instead/);
  });

  it('counts transfers into a wallet as its transactions', () => {
    const c = createWallet(t.db, cash);
    const g = createWallet(t.db, gcash);
    addTx('transfer', 100, c.id, g.id);
    expect(countWalletTransactions(t.db, g.id)).toBe(1);
  });

  it('soft-deletes an unused wallet', () => {
    createWallet(t.db, cash);
    const g = createWallet(t.db, gcash);
    deleteWallet(t.db, g.id);
    expect(listWalletBalances(t.db).map((w) => w.name)).toEqual(['Cash']);
    const row = t.raw.exec('select deleted_at from wallets where id = ?', [g.id]);
    expect(row[0].values[0][0]).not.toBeNull();
  });

  it('will not delete the only active wallet', () => {
    const c = createWallet(t.db, cash);
    expect(() => deleteWallet(t.db, c.id)).toThrow(RuleError);
  });
});

describe('updateWallet', () => {
  it('updates fields and validates them', () => {
    const c = createWallet(t.db, cash);
    updateWallet(t.db, c.id, { ...cash, name: 'Wallet in bag', color: 'wine' });
    const [w] = listWalletBalances(t.db);
    expect(w.name).toBe('Wallet in bag');
    expect(w.color).toBe('wine');
    expect(() => updateWallet(t.db, c.id, { ...cash, name: ' ' })).toThrow(ValidationError);
  });

  it('fails for a wallet that does not exist', () => {
    expect(() => updateWallet(t.db, 'missing', cash)).toThrow(/not found/);
  });
});
