import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';

import AppLockScreen from '@/app/app-lock';
import { ThemeProvider } from '@/theme/theme-context';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemSync: jest.fn(), removeItemSync: jest.fn() },
}));

const hasHardware = LocalAuthentication.hasHardwareAsync as jest.Mock;
const isEnrolled = LocalAuthentication.isEnrolledAsync as jest.Mock;
const authenticate = LocalAuthentication.authenticateAsync as jest.Mock;
const getItem = Storage.getItemSync as jest.Mock;
const setItem = Storage.setItemSync as jest.Mock;
const removeItem = Storage.removeItemSync as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  getItem.mockReturnValue(null);
  hasHardware.mockResolvedValue(true);
  isEnrolled.mockResolvedValue(true);
});

async function renderScreen() {
  await render(
    <ThemeProvider>
      <AppLockScreen />
    </ThemeProvider>,
  );
  return screen.getByLabelText('Require unlock');
}

describe('/app-lock screen', () => {
  it('explains the setting', async () => {
    await renderScreen();
    expect(screen.getByText(/after you have been away for 1 minute/)).toBeTruthy();
  });

  it('refuses to turn on without hardware', async () => {
    hasHardware.mockResolvedValue(false);
    const toggle = await renderScreen();
    await fireEvent(toggle, 'valueChange', true);
    expect(await screen.findByText(/needs a screen lock, fingerprint or face/)).toBeTruthy();
    expect(authenticate).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('refuses to turn on without an enrolled fingerprint, face or PIN', async () => {
    isEnrolled.mockResolvedValue(false);
    const toggle = await renderScreen();
    await fireEvent(toggle, 'valueChange', true);
    expect(await screen.findByText(/needs a screen lock, fingerprint or face/)).toBeTruthy();
    expect(authenticate).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('saves only after a successful authentication', async () => {
    authenticate.mockResolvedValue({ success: true });
    const toggle = await renderScreen();
    await fireEvent(toggle, 'valueChange', true);
    await waitFor(() => expect(setItem).toHaveBeenCalledWith('app_lock', '1'));
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it('does not save when authentication fails', async () => {
    authenticate.mockResolvedValue({ success: false });
    const toggle = await renderScreen();
    await fireEvent(toggle, 'valueChange', true);
    expect(await screen.findByText(/could not confirm it is you/)).toBeTruthy();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('needs a successful authentication to turn off', async () => {
    getItem.mockReturnValue('1');
    authenticate.mockResolvedValue({ success: false });
    const toggle = await renderScreen();
    await fireEvent(toggle, 'valueChange', false);
    expect(await screen.findByText(/could not confirm it is you/)).toBeTruthy();
    expect(removeItem).not.toHaveBeenCalled();

    authenticate.mockResolvedValue({ success: true });
    await fireEvent(screen.getByLabelText('Require unlock'), 'valueChange', false);
    await waitFor(() => expect(removeItem).toHaveBeenCalledWith('app_lock'));
  });
});
