/**
 * The saved theme choice. It lives in expo-sqlite's key-value store (same approach as the app
 * lock switch) so it can be read synchronously before the first render.
 */
import Storage from 'expo-sqlite/kv-store';

export type ThemePreference = 'dark' | 'light' | 'system';

const THEME_KEY = 'theme';

function parse(value: string | null): ThemePreference {
  return value === 'dark' || value === 'light' || value === 'system' ? value : 'dark';
}

/**
 * Unknown, missing or unreadable values give "dark", the app default. On web this sync read
 * fails until SQLite's worker has loaded (the provider sits above the database), so the
 * provider follows it up with getThemePreferenceAsync().
 */
export function getThemePreference(): ThemePreference {
  try {
    return parse(Storage.getItemSync(THEME_KEY));
  } catch {
    return 'dark';
  }
}

/**
 * The same saved choice, read without blocking; waits for SQLite's worker on web.
 * Null when the store can't be read, so a caller keeps what it already has.
 */
export async function getThemePreferenceAsync(): Promise<ThemePreference | null> {
  try {
    return parse(await Storage.getItem(THEME_KEY));
  } catch {
    return null;
  }
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    Storage.setItemSync(THEME_KEY, preference);
  } catch {
    // A storage problem must not block the theme change; it just won't be remembered.
  }
}
