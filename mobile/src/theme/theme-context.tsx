import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { colors, type ColorTokens } from './tokens';

/** "dark" is the app default (see docs/DESIGN.md). The setting screen arrives in M4. */
export type ThemePreference = 'dark' | 'light' | 'system';

type ThemeContextValue = {
  mode: 'dark' | 'light';
  colors: ColorTokens;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('dark');

  const value = useMemo<ThemeContextValue>(() => {
    const mode = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
    return { mode, colors: colors[mode], preference, setPreference };
  }, [preference, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return value;
}
