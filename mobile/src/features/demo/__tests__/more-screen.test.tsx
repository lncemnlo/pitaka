import { fireEvent, render, screen } from '@testing-library/react-native';

import MoreScreen from '@/app/(tabs)/more';
import { useDbKind } from '@/db/database-provider';
import { ThemeProvider } from '@/theme/theme-context';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));
jest.mock('@/db/database-provider', () => ({ useDbKind: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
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

  it('only lists theme settings as still to come', async () => {
    mockedKind.mockReturnValue('real');
    await renderMore();
    expect(screen.getByText(/^Theme settings arrive in milestone M4/)).toBeTruthy();
    expect(screen.queryByText(/App lock, export/)).toBeNull();
  });
});
