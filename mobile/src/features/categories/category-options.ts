import type { CategoryKind } from '@/db/schema';

/** Ionicons a category can use. Validated on write. */
export const CATEGORY_ICONS = [
  'fast-food-outline',
  'cart-outline',
  'bus-outline',
  'phone-portrait-outline',
  'flash-outline',
  'home-outline',
  'bag-handle-outline',
  'medkit-outline',
  'school-outline',
  'game-controller-outline',
  'gift-outline',
  'shirt-outline',
  'cafe-outline',
  'paw-outline',
  'heart-outline',
  'construct-outline',
  'briefcase-outline',
  'laptop-outline',
  'wallet-outline',
  'trending-up-outline',
  'cash-outline',
  'ellipsis-horizontal-circle-outline',
] as const;

export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export type DefaultCategory = { name: string; kind: CategoryKind; icon: CategoryIcon };

/** Starter categories, picked for everyday spending in the Philippines. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { kind: 'expense', name: 'Food', icon: 'fast-food-outline' },
  { kind: 'expense', name: 'Groceries', icon: 'cart-outline' },
  { kind: 'expense', name: 'Transport', icon: 'bus-outline' },
  { kind: 'expense', name: 'Load and data', icon: 'phone-portrait-outline' },
  { kind: 'expense', name: 'Bills and utilities', icon: 'flash-outline' },
  { kind: 'expense', name: 'Rent', icon: 'home-outline' },
  { kind: 'expense', name: 'Shopping', icon: 'bag-handle-outline' },
  { kind: 'expense', name: 'Health', icon: 'medkit-outline' },
  { kind: 'expense', name: 'Education', icon: 'school-outline' },
  { kind: 'expense', name: 'Entertainment', icon: 'game-controller-outline' },
  { kind: 'expense', name: 'Gifts', icon: 'gift-outline' },
  { kind: 'expense', name: 'Other', icon: 'ellipsis-horizontal-circle-outline' },
  { kind: 'income', name: 'Salary', icon: 'briefcase-outline' },
  { kind: 'income', name: 'Freelance', icon: 'laptop-outline' },
  { kind: 'income', name: 'Allowance', icon: 'wallet-outline' },
  { kind: 'income', name: 'Gifts', icon: 'gift-outline' },
  { kind: 'income', name: 'Other', icon: 'ellipsis-horizontal-circle-outline' },
];
