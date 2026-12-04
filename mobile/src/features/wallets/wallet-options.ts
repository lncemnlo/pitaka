import type { CARD_NETWORKS, WalletType } from '@/db/schema';
import { walletCardColors, type WalletCardColor } from '@/theme/tokens';

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Cash',
  ewallet: 'E-wallet',
  bank: 'Bank',
  other: 'Other',
  credit: 'Credit card',
};

/** Ionicons names a wallet can use. Validated on write. */
export const WALLET_ICONS = [
  'cash-outline',
  'phone-portrait-outline',
  'business-outline',
  'card-outline',
  'wallet-outline',
  'briefcase-outline',
  'home-outline',
  'gift-outline',
] as const;

export type WalletIcon = (typeof WALLET_ICONS)[number];

export const DEFAULT_ICON_FOR_TYPE: Record<WalletType, WalletIcon> = {
  cash: 'cash-outline',
  ewallet: 'phone-portrait-outline',
  bank: 'business-outline',
  other: 'wallet-outline',
  credit: 'card-outline',
};

export const WALLET_COLOR_KEYS = Object.keys(walletCardColors) as [
  WalletCardColor,
  ...WalletCardColor[],
];

export const WALLET_COLOR_LABELS: Record<WalletCardColor, string> = {
  graphite: 'Graphite',
  midnight: 'Midnight blue',
  indigo: 'Indigo',
  forest: 'Forest',
  wine: 'Wine',
  teal: 'Teal',
};

/** Card networks as plain text on a card (no network logos). */
export const CARD_NETWORK_LABELS: Record<(typeof CARD_NETWORKS)[number], string> = {
  visa: 'VISA',
  mastercard: 'Mastercard',
  jcb: 'JCB',
  amex: 'AMEX',
};

/** Hex for a stored colour key, falling back to graphite for unknown values. */
export function walletColorHex(key: string): string {
  return walletCardColors[key as WalletCardColor] ?? walletCardColors.graphite;
}
