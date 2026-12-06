import { fireEvent, render, screen } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';

import ThemeScreen from '@/app/theme';
import { ThemeProvider } from '@/theme/theme-context';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemSync: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const getItem = Storage.getItemSync as jest.Mock;
const setItem = Storage.setItemSync as jest.Mock;

async function renderScreen() {
  await render(
    <ThemeProvider>
      <ThemeScreen />
    </ThemeProvider>,
  );
}

describe('Theme screen', () => {
  beforeEach(() => {
    getItem.mockReset();
    setItem.mockReset();
    getItem.mockReturnValue(null);
  });

  it('lists the three choices with the current one selected', async () => {
    await renderScreen();
    expect(screen.getByRole('radio', { name: 'Dark', selected: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Light', selected: false })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Match phone', selected: false })).toBeTruthy();
    expect(screen.getByText("Match phone follows your phone's dark mode setting.")).toBeTruthy();
  });

  it('saves and selects Light when pressed', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));
    expect(setItem).toHaveBeenCalledWith('theme', 'light');
    expect(screen.getByRole('radio', { name: 'Light', selected: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Dark', selected: false })).toBeTruthy();
  });
});
