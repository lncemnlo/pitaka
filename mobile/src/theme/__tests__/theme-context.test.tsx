import { act, render } from '@testing-library/react-native';
import { useEffect } from 'react';
import Storage from 'expo-sqlite/kv-store';
import * as ReactNative from 'react-native';

import { ThemeProvider, useTheme } from '../theme-context';
import { colors } from '../tokens';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemSync: jest.fn(), getItem: jest.fn() },
}));

const getItem = Storage.getItemSync as jest.Mock;
const getItemAsync = Storage.getItem as jest.Mock;
const setItem = Storage.setItemSync as jest.Mock;
const scheme = jest.spyOn(ReactNative, 'useColorScheme');

type Theme = ReturnType<typeof useTheme>;
const seen: Theme[] = [];
const latest = new Proxy({} as Theme, {
  get: (_target, key) => seen[seen.length - 1][key as keyof Theme],
});
function Probe() {
  const theme = useTheme();
  useEffect(() => {
    seen.push(theme);
  });
  return null;
}

async function renderProvider() {
  await render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    getItem.mockReset();
    setItem.mockReset();
    getItemAsync.mockReset();
    // By default the async read agrees with the sync one.
    getItemAsync.mockImplementation(async () => getItem());
    scheme.mockReset();
    scheme.mockReturnValue('dark');
  });

  it('starts with the saved preference on the first render', async () => {
    getItem.mockReturnValue('light');
    await renderProvider();
    expect(latest.preference).toBe('light');
    expect(latest.colors).toEqual(colors.light);
  });

  it('defaults to dark when nothing is saved', async () => {
    getItem.mockReturnValue(null);
    await renderProvider();
    expect(latest.preference).toBe('dark');
    expect(latest.mode).toBe('dark');
  });

  it('follows the phone when the preference is system', async () => {
    getItem.mockReturnValue('system');
    scheme.mockReturnValue('light');
    await renderProvider();
    expect(latest.mode).toBe('light');
    scheme.mockReturnValue('dark');
    await renderProvider();
    expect(latest.mode).toBe('dark');
  });

  it('saves and applies a new preference', async () => {
    getItem.mockReturnValue(null);
    await renderProvider();
    await act(async () => latest.setPreference('light'));
    expect(setItem).toHaveBeenCalledWith('theme', 'light');
    expect(latest.mode).toBe('light');
  });

  it('picks up the saved choice once storage is ready (cold start on web)', async () => {
    // On web the sync read throws until SQLite's worker loads; the async read waits for it.
    getItem.mockImplementation(() => {
      throw new Error('The SQLite web worker has not finished loading');
    });
    getItemAsync.mockResolvedValue('light');
    await renderProvider();
    await act(async () => {});
    expect(latest.preference).toBe('light');
    expect(latest.mode).toBe('light');
  });

  it('keeps a choice the user made before the async read finished', async () => {
    getItem.mockReturnValue(null);
    let finish: (value: string) => void = () => {};
    getItemAsync.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderProvider();
    await act(async () => latest.setPreference('system'));
    await act(async () => finish('light'));
    expect(latest.preference).toBe('system');
  });
});
