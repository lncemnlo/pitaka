import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import AboutScreen from '@/app/about';
import { ThemeProvider } from '@/theme/theme-context';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.2.3' } },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));

async function renderAbout() {
  await render(
    <ThemeProvider>
      <AboutScreen />
    </ThemeProvider>,
  );
}

describe('About screen', () => {
  it('shows the version and the Your data section', async () => {
    await renderAbout();
    expect(screen.getByText('Version 1.2.3')).toBeTruthy();
    expect(screen.getByText('Your data')).toBeTruthy();
    expect(screen.getByText(/stored only on this phone/)).toBeTruthy();
    expect(screen.getByText(/Nothing is sent anywhere/)).toBeTruthy();
    expect(screen.getByText('Built by Lance Manalo as a portfolio project.')).toBeTruthy();
  });

  it('opens the GitHub page from the source code row', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderAbout();
    await fireEvent.press(screen.getByRole('link', { name: /^Source code/ }));
    expect(openURL).toHaveBeenCalledWith('https://github.com/lncemnlo/pitaka');
    openURL.mockRestore();
  });
});
