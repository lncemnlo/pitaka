import { fireEvent, render, screen } from '@testing-library/react-native';

import MoreScreen from '@/app/(tabs)/more';
import { useDbKind } from '@/db/database-provider';
import { ThemeProvider } from '@/theme/theme-context';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));
jest.mock('@/db/database-provider', () => ({ useDbKind: jest.fn() }));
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

const mockedKind = jest.mocked(useDbKind);

async function renderMore() {
  await render(
    <ThemeProvider>
      <MoreScreen />
    </ThemeProvider>,
  );
}

describe('More tab rows', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('offers a sample month when demo mode is off', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    expect(screen.getByText('Try Pitaka with a sample month')).toBeTruthy();
    expect(screen.queryByText('On - showing sample data')).toBeNull();
  });

  it('says sample data is showing when demo mode is on', async () => {
    mockedKind.mockReturnValue('demo');
    await renderMore();
    expect(screen.getByText('On - showing sample data')).toBeTruthy();
  });

  it('opens the demo mode screen', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    await fireEvent.press(screen.getByRole('button', { name: /^Demo mode/ }));
    expect(mockPush).toHaveBeenCalledWith('/demo-mode');
  });

  it('opens export and app lock', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    await fireEvent.press(screen.getByRole('button', { name: /^Export/ }));
    expect(mockPush).toHaveBeenCalledWith('/export');
    await fireEvent.press(screen.getByRole('button', { name: /^App lock/ }));
    expect(mockPush).toHaveBeenCalledWith('/app-lock');
  });

  it('lists About last, shows the version and opens /about', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    expect(screen.getByText('Version 1.2.3 and privacy')).toBeTruthy();
    const buttons = screen.getAllByRole('button');
    expect(buttons[buttons.length - 1]).toBe(screen.getByRole('button', { name: /^About Pitaka/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^About Pitaka/ }));
    expect(mockPush).toHaveBeenCalledWith('/about');
  });

  it('no longer says theme settings are still to come', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    expect(screen.queryByText(/milestone M4/)).toBeNull();
    expect(
      screen.getByText('Budgets and the monthly summary are on the Budgets tab.'),
    ).toBeTruthy();
  });

  it('shows the current theme and opens the theme screen', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    expect(screen.getByText('Dark')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Theme/ }));
    expect(mockPush).toHaveBeenCalledWith('/theme');
  });
});
