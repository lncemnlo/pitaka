import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { ThemeProvider } from '@/theme/theme-context';

import { AppLockGate } from '../app-lock-gate';

jest.mock('expo-local-authentication', () => ({
  authenticateAsync: jest.fn(),
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemSync: jest.fn(), removeItemSync: jest.fn() },
}));

const authenticate = LocalAuthentication.authenticateAsync as jest.Mock;
const getItem = Storage.getItemSync as jest.Mock;

let emit: (state: AppStateStatus) => void;

beforeEach(() => {
  jest.restoreAllMocks();
  authenticate.mockReset();
  getItem.mockReset();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    emit = handler;
    return { remove: jest.fn() };
  });
});

async function renderGate() {
  await render(
    <ThemeProvider>
      <AppLockGate>
        <Text>Balance 1,000</Text>
      </AppLockGate>
    </ThemeProvider>,
  );
}

describe('AppLockGate', () => {
  it('shows the children and never prompts when the lock is off', async () => {
    getItem.mockReturnValue(null);
    await renderGate();
    expect(screen.getByText('Balance 1,000')).toBeTruthy();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('hides the children and prompts once on launch', async () => {
    getItem.mockReturnValue('1');
    authenticate.mockResolvedValue({ success: false });
    await renderGate();
    expect(screen.queryByText('Balance 1,000')).toBeNull();
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeTruthy();
    expect(authenticate).toHaveBeenCalledTimes(1);
    expect(authenticate).toHaveBeenCalledWith({
      promptMessage: 'Unlock Pitaka',
      disableDeviceFallback: false,
    });
  });

  it('shows the children after a successful authentication', async () => {
    getItem.mockReturnValue('1');
    authenticate.mockResolvedValue({ success: true });
    await renderGate();
    expect(await screen.findByText('Balance 1,000')).toBeTruthy();
  });

  it('stays locked after a failed attempt, and the button tries again', async () => {
    getItem.mockReturnValue('1');
    authenticate.mockResolvedValue({ success: false });
    await renderGate();
    expect(screen.queryByText('Balance 1,000')).toBeNull();

    authenticate.mockResolvedValue({ success: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText('Balance 1,000')).toBeTruthy();
    expect(authenticate).toHaveBeenCalledTimes(2);
  });

  it('locks again after 60 seconds in the background', async () => {
    getItem.mockReturnValue('1');
    authenticate.mockResolvedValue({ success: true });
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await renderGate();
    expect(await screen.findByText('Balance 1,000')).toBeTruthy();

    authenticate.mockResolvedValue({ success: false });
    await act(async () => emit('background'));
    now.mockReturnValue(1_000_000 + 60_000);
    await act(async () => emit('active'));
    expect(screen.queryByText('Balance 1,000')).toBeNull();
    expect(authenticate).toHaveBeenCalledTimes(2);
  });

  it('stays unlocked after 59 seconds in the background', async () => {
    getItem.mockReturnValue('1');
    authenticate.mockResolvedValue({ success: true });
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await renderGate();
    expect(await screen.findByText('Balance 1,000')).toBeTruthy();

    await act(async () => emit('background'));
    now.mockReturnValue(1_000_000 + 59_000);
    await act(async () => emit('active'));
    expect(screen.getByText('Balance 1,000')).toBeTruthy();
    expect(authenticate).toHaveBeenCalledTimes(1);
  });
});
