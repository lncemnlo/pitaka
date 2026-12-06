import Storage from 'expo-sqlite/kv-store';

import { getThemePreference, setThemePreference } from '../theme-setting';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemSync: jest.fn() },
}));

const getItem = Storage.getItemSync as jest.Mock;
const setItem = Storage.setItemSync as jest.Mock;

describe('theme setting', () => {
  beforeEach(() => {
    getItem.mockReset();
    setItem.mockReset();
  });

  it('round-trips a saved choice', () => {
    const store = new Map<string, string>();
    getItem.mockImplementation((key: string) => store.get(key) ?? null);
    setItem.mockImplementation((key: string, value: string) => store.set(key, value));
    setThemePreference('light');
    expect(setItem).toHaveBeenCalledWith('theme', 'light');
    expect(getThemePreference()).toBe('light');
    setThemePreference('system');
    expect(getThemePreference()).toBe('system');
  });

  it('falls back to dark for a missing or unknown value', () => {
    getItem.mockReturnValue(null);
    expect(getThemePreference()).toBe('dark');
    getItem.mockReturnValue('purple');
    expect(getThemePreference()).toBe('dark');
  });

  it('falls back to dark when storage throws', () => {
    getItem.mockImplementation(() => {
      throw new Error('no storage');
    });
    setItem.mockImplementation(() => {
      throw new Error('no storage');
    });
    expect(getThemePreference()).toBe('dark');
    expect(() => setThemePreference('light')).not.toThrow();
  });
});
