/**
 * One believable Philippine month of sample data for demo mode (FR-14). Everything goes through
 * the same repos as user input, so every row passes the same validation. No randomness: the
 * amounts come from the fixed table below, so two runs with the same inputs match exactly.
 */
import type { CategoryKind } from '@/db/schema';
import { seedDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { createBill, markBillPaid } from '@/features/bills/bill-repo';
import {
  budgetLevel,
  setBudget,
  spentByCategory,
  type BudgetLevel,
} from '@/features/budgets/budget-repo';
import { listCategories } from '@/features/categories/category-repo';
import { createTransaction } from '@/features/transactions/transaction-repo';
import { createWallet, listWalletBalances, updateWallet } from '@/features/wallets/wallet-repo';
import { monthRange, type MonthRef } from '@/lib/dates';

type WalletKey = 'cash' | 'gcash' | 'bdo' | 'card';

type Entry = {
  /** Day of the month, 1–28 so it exists in every month. */
  day: number;
  hour: number;
  type: 'expense' | 'income' | 'transfer';
  wallet: WalletKey;
  /** Transfers only: where the money goes. */
  to?: WalletKey;
  /** Expense or income category name; transfers have none. */
  category?: string;
  centavos: number;
  note: string;
};

/** Pesos (may include centavos) to integer centavos. */
const peso = (amount: number): number => Math.round(amount * 100);

const expense = (
  day: number,
  hour: number,
  wallet: WalletKey,
  category: string,
  pesos: number,
  note: string,
): Entry => ({ day, hour, type: 'expense', wallet, category, centavos: peso(pesos), note });

const income = (
  day: number,
  hour: number,
  wallet: WalletKey,
  category: string,
  pesos: number,
  note: string,
): Entry => ({ day, hour, type: 'income', wallet, category, centavos: peso(pesos), note });

const transfer = (
  day: number,
  hour: number,
  wallet: WalletKey,
  to: WalletKey,
  pesos: number,
  note: string,
): Entry => ({ day, hour, type: 'transfer', wallet, to, centavos: peso(pesos), note });

const TRANSPORT = 'Transport';
const GROCERIES = 'Groceries';
const FOOD = 'Food';

const ENTRIES: readonly Entry[] = [
  income(15, 9, 'bdo', 'Salary', 20000, 'Salary, first half'),
  income(28, 9, 'bdo', 'Salary', 20000, 'Salary, second half'),
  income(10, 14, 'gcash', 'Freelance', 3500, 'Logo design side job'),

  transfer(2, 10, 'bdo', 'cash', 3000, 'ATM withdrawal'),
  transfer(3, 12, 'bdo', 'gcash', 2000, 'Cash in to GCash'),
  transfer(16, 10, 'bdo', 'gcash', 2500, 'Cash in to GCash'),
  transfer(17, 11, 'bdo', 'card', 6000, 'Credit card payment'),

  expense(1, 9, 'bdo', 'Rent', 8000, 'Room rent'),

  expense(1, 17, 'card', GROCERIES, 1250.75, 'Weekly groceries'),
  expense(8, 11, 'gcash', GROCERIES, 980.5, 'Groceries and toiletries'),
  expense(15, 17, 'card', GROCERIES, 1420, 'Weekly groceries'),
  expense(22, 11, 'card', GROCERIES, 1105.25, 'Weekly groceries'),
  expense(27, 17, 'cash', GROCERIES, 760, 'Market run'),

  expense(1, 12, 'cash', FOOD, 185, 'Lunch at the carinderia'),
  expense(2, 19, 'gcash', FOOD, 420, 'Dinner with friends'),
  expense(4, 8, 'cash', FOOD, 95, 'Breakfast'),
  expense(5, 13, 'cash', FOOD, 160, 'Lunch'),
  expense(7, 20, 'card', FOOD, 850, 'Pizza night'),
  expense(9, 12, 'cash', FOOD, 140, 'Lunch'),
  expense(11, 19, 'gcash', FOOD, 560, 'Dinner out'),
  expense(13, 13, 'cash', FOOD, 175, 'Lunch'),
  expense(14, 20, 'card', FOOD, 1200, 'Birthday dinner'),
  expense(18, 12, 'cash', FOOD, 150, 'Lunch'),
  expense(20, 19, 'gcash', FOOD, 480, 'Dinner out'),
  expense(23, 13, 'cash', FOOD, 165, 'Lunch'),
  expense(25, 20, 'card', FOOD, 920, 'Family dinner'),
  expense(26, 8, 'cash', FOOD, 85, 'Coffee and pandesal'),
  expense(28, 12, 'cash', FOOD, 190, 'Lunch'),

  expense(2, 7, 'cash', TRANSPORT, 48, 'Jeepney fare'),
  expense(3, 18, 'gcash', TRANSPORT, 285, 'Grab ride home'),
  expense(6, 8, 'cash', TRANSPORT, 60, 'Jeepney and tricycle'),
  expense(9, 7, 'cash', TRANSPORT, 48, 'Jeepney fare'),
  expense(10, 19, 'gcash', TRANSPORT, 320, 'Grab ride'),
  expense(12, 8, 'cash', TRANSPORT, 55, 'Jeepney fare'),
  expense(16, 7, 'cash', TRANSPORT, 48, 'Jeepney fare'),
  expense(19, 19, 'gcash', TRANSPORT, 350, 'Grab ride in the rain'),
  expense(21, 8, 'cash', TRANSPORT, 60, 'Jeepney and tricycle'),
  expense(24, 7, 'cash', TRANSPORT, 48, 'Jeepney fare'),
  expense(27, 18, 'gcash', TRANSPORT, 295, 'Grab ride home'),

  expense(3, 9, 'gcash', 'Load and data', 100, 'Mobile load'),
  expense(12, 9, 'gcash', 'Load and data', 299, 'Data promo'),
  expense(24, 9, 'gcash', 'Load and data', 100, 'Mobile load'),

  expense(6, 10, 'gcash', 'Bills and utilities', 480, 'Water bill'),

  expense(8, 15, 'card', 'Shopping', 1899, 'New sneakers'),
  expense(20, 16, 'gcash', 'Shopping', 650, 'Phone case'),

  expense(11, 10, 'cash', 'Health', 350, 'Vitamins'),
  expense(19, 18, 'card', 'Health', 1450, 'Dental cleaning'),

  expense(12, 20, 'card', 'Entertainment', 450, 'Movie night'),
  expense(21, 21, 'gcash', 'Entertainment', 169, 'Streaming subscription'),

  expense(14, 15, 'cash', 'Gifts', 800, 'Birthday gift for a friend'),
  expense(23, 11, 'cash', 'Other', 120, 'Printing and photocopy'),
];

/**
 * Entries in these categories feed the three sample budgets. If `now` is too early in the month
 * for them to have happened yet, they are moved to `now` instead of skipped, so the budgets
 * always have spending to measure.
 */
const BUDGET_CATEGORIES = new Set([TRANSPORT, GROCERIES, FOOD]);

/** A budget amount that lands in `level` for `spent`; whole pesos when that still works. */
function budgetFor(spent: number, level: BudgetLevel): number {
  // Budget as a share of spending: 'ok' ≈ 60% used, 'warning' ≈ 90% used, 'over' > 100% used.
  const exact = Math.max(
    1,
    {
      ok: Math.ceil(spent / 0.6),
      warning: Math.floor(spent / 0.9),
      over: Math.floor(spent * 0.8),
    }[level],
  );
  const wholePesos = Math.max(1, Math.round(exact / 100)) * 100;
  return budgetLevel(spent, wholePesos) === level ? wholePesos : exact;
}

/**
 * Fill an empty, migrated database with a sample month. Entries dated after `now` are left
 * out, so a call early in the month gives a smaller (but still complete) month.
 */
export function seedSampleMonth(db: Db, month: MonthRef, now: number): void {
  seedDefaults(db);

  db.transaction((tx) => {
    const t = tx as unknown as Db;
    const { from, to } = monthRange(month);
    const at = (day: number, hour: number) =>
      new Date(month.year, month.month, day, hour).getTime();
    // Never in the future, never before the month starts.
    const clamp = (ts: number) => Math.max(from, Math.min(ts, now));

    // seedDefaults already made "Cash"; use it instead of adding a second one.
    const cash = listWalletBalances(t).find((w) => w.name === 'Cash');
    if (!cash) {
      throw new Error('Sample data needs the default Cash wallet');
    }
    updateWallet(t, cash.id, {
      name: 'Cash',
      type: 'cash',
      color: 'graphite',
      icon: 'cash-outline',
      openingBalanceCentavos: peso(1500),
    });
    const gcash = createWallet(t, {
      name: 'GCash',
      type: 'ewallet',
      color: 'brand',
      icon: 'phone-portrait-outline',
      presetId: 'gcash',
      openingBalanceCentavos: peso(500),
    });
    const bdo = createWallet(t, {
      name: 'BDO Savings',
      type: 'bank',
      color: 'brand',
      icon: 'business-outline',
      presetId: 'bdo',
      cardNetwork: 'visa',
      last4: '4821',
      openingBalanceCentavos: peso(15000),
    });
    const card = createWallet(t, {
      name: 'BDO Credit Card',
      type: 'credit',
      color: 'brand',
      icon: 'card-outline',
      presetId: 'bdo-credit',
      cardNetwork: 'mastercard',
      last4: '7305',
      creditLimitCentavos: peso(50000),
      openingBalanceCentavos: -peso(3200),
    });
    const walletIds: Record<WalletKey, string> = {
      cash: cash.id,
      gcash: gcash.id,
      bdo: bdo.id,
      card: card.id,
    };

    const categoryId = (name: string, kind: CategoryKind): string => {
      const found = listCategories(t, kind).find((c) => c.name === name);
      if (!found) {
        throw new Error(`Sample data needs the default ${kind} category "${name}"`);
      }
      return found.id;
    };

    for (const entry of ENTRIES) {
      const planned = at(entry.day, entry.hour);
      const core = entry.category !== undefined && BUDGET_CATEGORIES.has(entry.category);
      if (planned > now && !core) {
        continue;
      }
      createTransaction(t, {
        type: entry.type,
        amountCentavos: entry.centavos,
        walletId: walletIds[entry.wallet],
        toWalletId: entry.to ? walletIds[entry.to] : null,
        categoryId: entry.category ? categoryId(entry.category, entry.type as CategoryKind) : null,
        note: entry.note,
        occurredAt: core ? clamp(planned) : planned,
      });
    }

    // Budgets sized from what was actually spent: one under, one near, one over.
    const spent = spentByCategory(t, from, to);
    const budgetPlan: [string, BudgetLevel][] = [
      [TRANSPORT, 'ok'],
      [GROCERIES, 'warning'],
      [FOOD, 'over'],
    ];
    for (const [name, level] of budgetPlan) {
      const id = categoryId(name, 'expense');
      setBudget(t, { categoryId: id, amountCentavos: budgetFor(spent.get(id) ?? 0, level) });
    }

    // Bills: one already paid this month, one due in a couple of days, one later on. Due days
    // are relative to `now` (short months fall back to their last day).
    const today = new Date(now).getDate();
    const utilities = categoryId('Bills and utilities', 'expense');
    const paidDueDay = Math.max(1, today - 5);
    const electric = createBill(t, {
      name: 'Electric bill',
      amountCentavos: peso(2380),
      walletId: bdo.id,
      categoryId: utilities,
      dueDay: paidDueDay,
      remindDaysBefore: 3,
    });
    markBillPaid(t, electric.id, month, {
      occurredAt: clamp(at(paidDueDay, 10)),
    });
    createBill(t, {
      name: 'Internet',
      amountCentavos: peso(1499),
      walletId: gcash.id,
      categoryId: utilities,
      dueDay: Math.min(31, today + 2),
      remindDaysBefore: 3,
    });
    createBill(t, {
      name: 'Phone plan',
      amountCentavos: peso(799),
      walletId: bdo.id,
      categoryId: utilities,
      dueDay: Math.min(31, today + 12),
      remindDaysBefore: 2,
    });
  });
}
