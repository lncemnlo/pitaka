/**
 * Design tokens for the "Hatinggabi" design system.
 * Source of truth: docs/DESIGN.md. Change values there first, then here.
 */

export type ColorTokens = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  warning: string;
  danger: string;
  dangerSoft: string;
};

export const colors: Record<'dark' | 'light', ColorTokens> = {
  dark: {
    bg: '#111413',
    surface: '#1C211F',
    surfaceRaised: '#252B29',
    border: '#2E3532',
    textPrimary: '#E8ECEA',
    textSecondary: '#8C9692',
    textMuted: '#6B7571',
    accent: '#B6F09C',
    onAccent: '#111413',
    accentSoft: '#24361E',
    warning: '#F5C86B',
    danger: '#FF8A80',
    dangerSoft: '#3A1F1D',
  },
  light: {
    bg: '#F6F7F6',
    surface: '#FFFFFF',
    surfaceRaised: '#EEF1EF',
    border: '#DDE2DF',
    textPrimary: '#111413',
    textSecondary: '#5D6763',
    textMuted: '#7A8480',
    accent: '#2F7A2B',
    onAccent: '#FFFFFF',
    accentSoft: '#E3F4DA',
    warning: '#946200',
    danger: '#C0362C',
    dangerSoft: '#FCE8E6',
  },
};

/** Colours a user can pick for a wallet card. White text sits on all of them. */
export const walletCardColors = {
  graphite: '#24292B',
  midnight: '#1E3A5F',
  indigo: '#2E2A5C',
  forest: '#1D3B2C',
  wine: '#4A1F2A',
  teal: '#0F4A4A',
} as const;

export type WalletCardColor = keyof typeof walletCardColors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 14, card: 16, pill: 999 } as const;

/** Inter font family names, as registered with expo-font in the root layout. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const;

export const typography = {
  display: { fontFamily: fonts.semibold, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Minimum touch target, in dp. */
export const minTouchTarget = 48;
