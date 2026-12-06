import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

import {
  getThemePreference,
  getThemePreferenceAsync,
  setThemePreference,
  type ThemePreference,
} from './theme-setting';
import { colors, type ColorTokens } from './tokens';

/** "dark" is the app default (see docs/DESIGN.md). The choice is saved across launches. */
export type { ThemePreference };

type ThemeContextValue = {
  mode: 'dark' | 'light';
  colors: ColorTokens;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(getThemePreference);
  const chosen = useRef(false);

  // The sync read above gives "dark" on a cold web start (SQLite's worker isn't loaded yet);
  // this async read corrects it once the worker is up. Elsewhere it just confirms the value.
  useEffect(() => {
    let active = true;
    void getThemePreferenceAsync().then((saved) => {
      if (active && saved && !chosen.current) {
        setPreferenceState(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    chosen.current = true;
    setPreferenceState(next);
    setThemePreference(next);
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const mode = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
    return { mode, colors: colors[mode], preference, setPreference };
  }, [preference, system, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return value;
}
