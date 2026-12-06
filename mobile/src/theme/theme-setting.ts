/**
 * The saved theme choice. It lives in expo-sqlite's key-value store (same approach as the app
 * lock switch) so it can be read synchronously before the first render.
 */
import Storage from 'expo-sqlite/kv-store';

export type ThemePreference = 'dark' | 'light' | 'system';

const THEME_KEY = 'theme';

/** Unknown, missing or unreadable values give "dark", the app default. */
export function getThemePreference(): ThemePreference {
  try {
    const value = Storage.getItemSync(THEME_KEY);
    return value === 'dark' || value === 'light' || value === 'system' ? value : 'dark';
  } catch {
    return 'dark';
  }
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    Storage.setItemSync(THEME_KEY, preference);
  } catch {
    // A storage problem must not block the theme change; it just won't be remembered.
  }
}
