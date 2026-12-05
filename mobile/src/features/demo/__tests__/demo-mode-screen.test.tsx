import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import DemoModeScreen from '@/app/demo-mode';
import { useDbKind } from '@/db/database-provider';
import { enterDemoMode, exitDemoMode } from '@/features/demo/demo-mode';
import { ThemeProvider } from '@/theme/theme-context';

const mockReload = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  router: { canGoBack: () => true, back: () => mockBack(), replace: jest.fn() },
}));
jest.mock('@/features/demo/demo-mode', () => ({
  enterDemoMode: jest.fn(),
  exitDemoMode: jest.fn(),
}));
jest.mock('@/db/database-provider', () => ({
  useDbKind: jest.fn(),
  useReloadDatabase: () => mockReload,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const mockedKind = jest.mocked(useDbKind);
const mockedEnter = jest.mocked(enterDemoMode);
const mockedExit = jest.mocked(exitDemoMode);

async function renderScreen() {
  await render(
    <ThemeProvider>
      <DemoModeScreen />
    </ThemeProvider>,
  );
}

describe('Demo mode screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedEnter.mockResolvedValue(undefined);
    mockedExit.mockResolvedValue(undefined);
  });

  it('turns demo mode on: confirm, enter, then reload and go back', async () => {
    mockedKind.mockReturnValue('real');
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on demo mode' }));
    expect(mockedEnter).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));

    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    expect(mockedEnter).toHaveBeenCalledTimes(1);
    expect(mockedExit).not.toHaveBeenCalled();
    expect(mockedEnter.mock.invocationCallOrder[0]).toBeLessThan(
      mockReload.mock.invocationCallOrder[0],
    );
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('turns demo mode off: confirm, exit, then reload and go back', async () => {
    mockedKind.mockReturnValue('demo');
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn off demo mode' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn off' }));

    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    expect(mockedExit).toHaveBeenCalledTimes(1);
    expect(mockedEnter).not.toHaveBeenCalled();
    expect(mockedExit.mock.invocationCallOrder[0]).toBeLessThan(
      mockReload.mock.invocationCallOrder[0],
    );
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('shows the error, does not reload, and leaves the button usable', async () => {
    mockedKind.mockReturnValue('real');
    mockedEnter.mockRejectedValueOnce(new Error('Disk is full'));
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on demo mode' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));

    expect(await screen.findByText('Disk is full')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(mockReload).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();

    // The button works again: a second attempt succeeds and clears the message.
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on demo mode' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    expect(mockedEnter).toHaveBeenCalledTimes(2);
  });

  it('does nothing when the dialog is cancelled', async () => {
    mockedKind.mockReturnValue('real');
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on demo mode' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(mockedEnter).not.toHaveBeenCalled();
    expect(mockedExit).not.toHaveBeenCalled();
    expect(mockReload).not.toHaveBeenCalled();
  });
});
