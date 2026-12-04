/**
 * Static catalogue of Philippine e-wallets, banks and credit cards to start a wallet from.
 * Brand-inspired colours only: no logos, brand assets or copied artwork (docs/DESIGN.md §6).
 * Each preset also keeps one of the app's own card colours and icons as its plain fallback, and
 * the user can change everything after choosing.
 */
import type { WalletType } from '@/db/schema';
import { walletCardColors, type WalletCardColor } from '@/theme/tokens';

import type { WalletIcon } from './wallet-options';

export type PresetGroup = 'E-wallets' | 'Banks & debit cards' | 'Credit cards';

/** Diagonal gradient from `from` to `to`; text and chip use `ink`, which must read on both stops. */
export type PresetStyle = {
  from: string;
  to: string;
  ink: 'light' | 'dark';
  accent?: string;
};

export type WalletPreset = {
  id: string;
  name: string;
  type: WalletType;
  color: WalletCardColor;
  icon: WalletIcon;
  group: PresetGroup;
  style: PresetStyle;
};

/** Ink colours for `PresetStyle.ink`. */
export const PRESET_INK = { light: '#FFFFFF', dark: '#111111' } as const;

// Approximate brand colours. A few stops are deepened from the real brand hue so the ink keeps
// at least 4.5:1 contrast (checked in __tests__/wallet-presets.test.ts).
const STYLES = {
  gcash: { from: '#0A6CFF', to: '#0047C9', ink: 'light' },
  maya: { from: '#0B0B0B', to: '#1A2B22', ink: 'light', accent: '#00D26A' },
  shopeepay: { from: '#CF3F1B', to: '#B52A12', ink: 'light' },
  grabpay: { from: '#00853B', to: '#00552A', ink: 'light' },
  coins: { from: '#1E4FD8', to: '#11308F', ink: 'light' },
  paypal: { from: '#003087', to: '#0070BA', ink: 'light' },
  bdo: { from: '#00337A', to: '#001F4D', ink: 'light', accent: '#FDB913' },
  bpi: { from: '#B5121B', to: '#7A0A10', ink: 'light' },
  metrobank: { from: '#0049A8', to: '#002A66', ink: 'light' },
  landbank: { from: '#00843D', to: '#005A2A', ink: 'light', accent: '#F5C400' },
  pnb: { from: '#00306E', to: '#001A3F', ink: 'light', accent: '#D2232A' },
  security: { from: '#0A5DA8', to: '#1F8040', ink: 'light' },
  rcbc: { from: '#0054A6', to: '#00346A', ink: 'light' },
  unionbank: { from: '#C94A07', to: '#A33A04', ink: 'light' },
  chinabank: { from: '#C8102E', to: '#8C0B20', ink: 'light' },
  eastwest: { from: '#6A1B7A', to: '#3F0F49', ink: 'light' },
  psbank: { from: '#0A4DA2', to: '#06306A', ink: 'light', accent: '#FFD200' },
  aub: { from: '#003B71', to: '#00223F', ink: 'light' },
  maybank: { from: '#FFC72C', to: '#E8A800', ink: 'dark' },
  cimb: { from: '#D71920', to: '#9A0F14', ink: 'light' },
  gotyme: { from: '#0B1F3A', to: '#0E3A5C', ink: 'light', accent: '#00D1C1' },
  tonik: { from: '#6C3BF5', to: '#B23BD6', ink: 'light' },
  seabank: { from: '#C2410C', to: '#9A3412', ink: 'light' },
  hsbc: { from: '#DB0011', to: '#8F000B', ink: 'light' },
  citi: { from: '#056DAE', to: '#003B70', ink: 'light' },
} as const satisfies Record<string, PresetStyle>;

type Row = readonly [id: string, name: string, color: WalletCardColor, style: PresetStyle];

const EWALLET_ROWS = [
  ['gcash', 'GCash', 'midnight', STYLES.gcash],
  ['maya', 'Maya', 'forest', STYLES.maya],
  ['shopeepay', 'ShopeePay', 'wine', STYLES.shopeepay],
  ['grabpay', 'GrabPay', 'forest', STYLES.grabpay],
  ['coins-ph', 'Coins.ph', 'indigo', STYLES.coins],
  ['paypal', 'PayPal', 'midnight', STYLES.paypal],
] as const satisfies readonly Row[];

const BANK_ROWS = [
  ['bdo', 'BDO', 'midnight', STYLES.bdo],
  ['bpi', 'BPI', 'wine', STYLES.bpi],
  ['metrobank', 'Metrobank', 'indigo', STYLES.metrobank],
  ['landbank', 'Landbank', 'forest', STYLES.landbank],
  ['pnb', 'PNB', 'midnight', STYLES.pnb],
  ['security-bank', 'Security Bank', 'teal', STYLES.security],
  ['rcbc', 'RCBC', 'indigo', STYLES.rcbc],
  ['unionbank', 'UnionBank', 'graphite', STYLES.unionbank],
  ['china-bank', 'China Bank', 'wine', STYLES.chinabank],
  ['eastwest', 'EastWest', 'indigo', STYLES.eastwest],
  ['psbank', 'PSBank', 'teal', STYLES.psbank],
  ['aub', 'AUB', 'graphite', STYLES.aub],
  ['maybank', 'Maybank', 'graphite', STYLES.maybank],
  ['cimb', 'CIMB', 'wine', STYLES.cimb],
  ['gotyme-bank', 'GoTyme Bank', 'teal', STYLES.gotyme],
  ['tonik', 'Tonik', 'indigo', STYLES.tonik],
  ['seabank', 'SeaBank', 'forest', STYLES.seabank],
  ['maya-bank', 'Maya Bank', 'forest', STYLES.maya],
] as const satisfies readonly Row[];

const CREDIT_ROWS = [
  ['bdo-credit', 'BDO Credit Card', 'midnight', STYLES.bdo],
  ['bpi-credit', 'BPI Credit Card', 'wine', STYLES.bpi],
  ['metrobank-credit', 'Metrobank Credit Card', 'indigo', STYLES.metrobank],
  ['security-bank-credit', 'Security Bank Credit Card', 'teal', STYLES.security],
  ['rcbc-credit', 'RCBC Credit Card', 'indigo', STYLES.rcbc],
  ['unionbank-credit', 'UnionBank Credit Card', 'graphite', STYLES.unionbank],
  ['eastwest-credit', 'EastWest Credit Card', 'indigo', STYLES.eastwest],
  ['hsbc-credit', 'HSBC Credit Card', 'graphite', STYLES.hsbc],
  ['china-bank-credit', 'China Bank Credit Card', 'wine', STYLES.chinabank],
  ['aub-credit', 'AUB Credit Card', 'graphite', STYLES.aub],
  ['pnb-credit', 'PNB Credit Card', 'midnight', STYLES.pnb],
  ['citi-unionbank-credit', 'Citi by UnionBank Credit Card', 'teal', STYLES.citi],
] as const satisfies readonly Row[];

function build(
  rows: readonly Row[],
  group: PresetGroup,
  type: WalletType,
  icon: WalletIcon,
): WalletPreset[] {
  return rows.map(([id, name, color, style]) => ({ id, name, type, color, icon, group, style }));
}

export const WALLET_PRESETS: readonly WalletPreset[] = [
  ...build(EWALLET_ROWS, 'E-wallets', 'ewallet', 'phone-portrait-outline'),
  ...build(BANK_ROWS, 'Banks & debit cards', 'bank', 'business-outline'),
  ...build(CREDIT_ROWS, 'Credit cards', 'credit', 'card-outline'),
];

export const PRESET_GROUP_ORDER: readonly PresetGroup[] = [
  'E-wallets',
  'Banks & debit cards',
  'Credit cards',
];

export type PresetSection = { group: PresetGroup; presets: readonly WalletPreset[] };

/** Presets split into their three groups, in display order. */
export function groupPresets(presets: readonly WalletPreset[]): PresetSection[] {
  return PRESET_GROUP_ORDER.map((group) => ({
    group,
    presets: presets.filter((p) => p.group === group),
  })).filter((section) => section.presets.length > 0);
}

export const WALLET_PRESET_GROUPS: readonly PresetSection[] = groupPresets(WALLET_PRESETS);

/** The preset with this id, or undefined for null, custom or since-removed ids. */
export function getPreset(id: string | null | undefined): WalletPreset | undefined {
  return id ? WALLET_PRESETS.find((p) => p.id === id) : undefined;
}

/** The special `color` value meaning "use the preset's brand gradient". */
export const BRAND_COLOR = 'brand';

export type WalletLook = {
  /** Solid fill (also the fallback behind a gradient). */
  solid: string;
  /** Set when the wallet uses its preset's brand gradient. */
  brand: PresetStyle | null;
};

/**
 * How a wallet is painted. Colour 'brand' with a known preset gives the gradient; 'brand' with an
 * unknown preset (e.g. removed in a later version) falls back to graphite; other keys are plain.
 */
export function resolveWalletLook(color: string, presetId: string | null | undefined): WalletLook {
  if (color === BRAND_COLOR) {
    const preset = getPreset(presetId);
    return preset
      ? { solid: preset.style.from, brand: preset.style }
      : { solid: walletCardColors.graphite, brand: null };
  }
  return {
    solid: walletCardColors[color as WalletCardColor] ?? walletCardColors.graphite,
    brand: null,
  };
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '');
}

/** Presets whose name contains the query, ignoring case and spaces. An empty query returns all. */
export function searchPresets(query: string): readonly WalletPreset[] {
  const needle = normalise(query);
  if (needle === '') {
    return WALLET_PRESETS;
  }
  return WALLET_PRESETS.filter((p) => normalise(p.name).includes(needle));
}
