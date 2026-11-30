/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { RuleError, ValidationError } from '@/lib/errors';
import { createTestDb, type TestDb } from '@/test-utils/test-db';

import { DEFAULT_CATEGORIES } from '../category-options';
import {
  createCategory,
  listCategories,
  setCategoryArchived,
  updateCategory,
} from '../category-repo';

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});
afterEach(() => t.close());

describe('seedDefaults', () => {
  it('adds the default categories and a Cash wallet on first run', () => {
    seedDefaults(t.db);
    const expense = listCategories(t.db, 'expense');
    const income = listCategories(t.db, 'income');
    expect(expense.length + income.length).toBe(DEFAULT_CATEGORIES.length);
    expect(expense.every((c) => c.isDefault)).toBe(true);
    expect(listWalletBalances(t.db).map((w) => w.name)).toEqual(['Cash']);
  });

  it('runs only once, even if the user later deletes things', () => {
    seedDefaults(t.db);
    t.raw.run('update wallets set deleted_at = 1');
    seedDefaults(t.db);
    expect(listWalletBalances(t.db)).toHaveLength(0);
    expect(listCategories(t.db, 'income')).toHaveLength(
      DEFAULT_CATEGORIES.filter((c) => c.kind === 'income').length,
    );
  });
});

describe('createCategory', () => {
  it('creates a custom category', () => {
    const c = createCategory(t.db, { name: 'Pets', kind: 'expense', icon: 'paw-outline' });
    expect(c.isDefault).toBe(false);
    expect(listCategories(t.db, 'expense').map((x) => x.name)).toEqual(['Pets']);
  });

  it('rejects a duplicate name in the same kind, ignoring case', () => {
    createCategory(t.db, { name: 'Food', kind: 'expense', icon: 'fast-food-outline' });
    expect(() =>
      createCategory(t.db, { name: ' food ', kind: 'expense', icon: 'cafe-outline' }),
    ).toThrow(ValidationError);
  });

  it('allows the same name for expense and income', () => {
    createCategory(t.db, { name: 'Gifts', kind: 'expense', icon: 'gift-outline' });
    expect(() =>
      createCategory(t.db, { name: 'Gifts', kind: 'income', icon: 'gift-outline' }),
    ).not.toThrow();
  });

  it('rejects icons outside the allowed list and over-long names', () => {
    expect(() =>
      createCategory(t.db, { name: 'X', kind: 'expense', icon: 'rocket' as never }),
    ).toThrow(ValidationError);
    expect(() =>
      createCategory(t.db, { name: 'x'.repeat(31), kind: 'expense', icon: 'cafe-outline' }),
    ).toThrow(/30 characters/);
  });
});

describe('updateCategory', () => {
  it('renames, but not onto another category’s name', () => {
    const a = createCategory(t.db, { name: 'Coffee', kind: 'expense', icon: 'cafe-outline' });
    createCategory(t.db, { name: 'Food', kind: 'expense', icon: 'fast-food-outline' });
    updateCategory(t.db, a.id, { name: 'Kape', icon: 'cafe-outline' });
    expect(listCategories(t.db, 'expense').map((c) => c.name)).toContain('Kape');
    expect(() => updateCategory(t.db, a.id, { name: 'FOOD', icon: 'cafe-outline' })).toThrow(
      ValidationError,
    );
  });

  it('allows keeping the same name with different capitalisation', () => {
    const a = createCategory(t.db, { name: 'coffee', kind: 'expense', icon: 'cafe-outline' });
    expect(() =>
      updateCategory(t.db, a.id, { name: 'Coffee', icon: 'cafe-outline' }),
    ).not.toThrow();
  });
});

describe('setCategoryArchived', () => {
  it('hides a category from the default list but keeps it when asked', () => {
    seedDefaults(t.db);
    const food = listCategories(t.db, 'expense').find((c) => c.name === 'Food')!;
    setCategoryArchived(t.db, food.id, true);
    expect(listCategories(t.db, 'expense').map((c) => c.name)).not.toContain('Food');
    const all = listCategories(t.db, 'expense', { includeArchived: true });
    expect(all[all.length - 1].name).toBe('Food'); // archived ones sort last
  });

  it('will not hide the last active category of a kind', () => {
    const only = createCategory(t.db, {
      name: 'Salary',
      kind: 'income',
      icon: 'briefcase-outline',
    });
    expect(() => setCategoryArchived(t.db, only.id, true)).toThrow(RuleError);
  });
});
