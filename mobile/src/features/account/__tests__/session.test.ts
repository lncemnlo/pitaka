import * as SecureStore from 'expo-secure-store';

import { ApiError, OfflineError, request } from '../api';
import {
  authorizedRequest,
  createAccount,
  deleteAccount,
  getAccountState,
  loadAccount,
  resetAccountForTests,
  signIn,
  signOut,
} from '../session';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockStore.set(key, value)),
  deleteItemAsync: jest.fn(async (key: string) => void mockStore.delete(key)),
}));

const ANA = { id: 'user-ana', email: 'ana@example.com' };

/** The API's sign-in rules: refresh tokens work once, access tokens until `expireAccess()`. */
function fakeAuth() {
  let n = 0;
  let access = '';
  let refresh = '';
  const calls: string[] = [];
  const pair = () => {
    n += 1;
    access = `access-${n}`;
    refresh = `refresh-${n}`;
    return { access_token: access, refresh_token: refresh };
  };
  const answer = (status: number, body?: unknown) => ({
    status,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
  });
  const auth = {
    calls,
    offline: false,
    expireAccess: () => (access = 'expired'),
    endLogin: () => ((access = 'ended'), (refresh = 'ended')),
    fetch: jest.fn(
      async (
        url: string,
        init: { method: string; headers: Record<string, string>; body?: string },
      ) => {
        const path = url.replace('https://api.test', '');
        calls.push(path);
        if (auth.offline) {
          throw new TypeError('Network request failed');
        }
        const body = init.body ? JSON.parse(init.body) : {};
        if (path === '/auth/register') {
          return answer(201, ANA);
        }
        if (path === '/auth/login') {
          return body.password === 'right password'
            ? answer(200, pair())
            : answer(401, { message: 'Wrong email or password.' });
        }
        if (path === '/auth/refresh') {
          return body.refresh_token === refresh
            ? answer(200, pair())
            : answer(401, { message: 'Your sign-in has expired. Sign in again.' });
        }
        if (path === '/auth/logout') {
          return answer(204);
        }
        if (init.method === 'DELETE' && body.password !== 'right password') {
          return answer(403, { message: 'Wrong password. Nothing was deleted.' });
        }
        return init.headers.Authorization === `Bearer ${access}`
          ? answer(200, path === '/me' ? ANA : { ok: path })
          : answer(401, { message: 'Sign in to continue.' });
      },
    ),
  };
  return auth;
}

const realFetch = global.fetch;
let auth: ReturnType<typeof fakeAuth>;

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test/';
  mockStore.clear();
  resetAccountForTests();
  auth = fakeAuth();
  global.fetch = auth.fetch as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
  delete process.env.EXPO_PUBLIC_API_URL;
});

const signedIn = { status: 'signed-in', account: { userId: ANA.id, email: ANA.email } };

describe('signing in', () => {
  it('stores only the refresh token, and only in secure storage', async () => {
    await signIn('ana@example.com', 'right password');
    expect(getAccountState()).toEqual(signedIn);
    const stored = [...mockStore.values()].join();
    expect(stored).toContain('refresh-1');
    expect(stored).not.toContain('access-1');
    expect(stored).not.toContain('right password');
  });

  it('stays signed in after the app restarts', async () => {
    await signIn('ana@example.com', 'right password');
    resetAccountForTests();
    await loadAccount();
    expect(getAccountState()).toEqual(signedIn);
    await expect(authorizedRequest('/sync/pull')).resolves.toEqual({ ok: '/sync/pull' });
  });

  it('passes on the reason when it fails', async () => {
    await loadAccount();
    await expect(signIn('ana@example.com', 'wrong')).rejects.toThrow('Wrong email or password.');
    expect(getAccountState()).toEqual({ status: 'signed-out', expired: false });
    expect(mockStore.size).toBe(0);
  });

  it('signs in right after creating an account', async () => {
    await createAccount('ana@example.com', 'right password');
    expect(auth.calls).toEqual(['/auth/register', '/auth/login', '/me']);
    expect(getAccountState()).toEqual(signedIn);
  });

  it('starts signed out when the stored sign-in cannot be read', async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('Could not decrypt'));
    await loadAccount();
    expect(getAccountState()).toEqual({ status: 'signed-out', expired: false });
  });
});

describe('requests as the signed-in user', () => {
  beforeEach(() => signIn('ana@example.com', 'right password'));

  it('renews an expired access token once for simultaneous requests', async () => {
    auth.expireAccess();
    auth.calls.length = 0;
    const answers = await Promise.all(['/a', '/b', '/c'].map((path) => authorizedRequest(path)));
    expect(answers).toEqual([{ ok: '/a' }, { ok: '/b' }, { ok: '/c' }]);
    expect(auth.calls.filter((path) => path === '/auth/refresh')).toHaveLength(1);
    expect([...mockStore.values()].join()).toContain('refresh-2');
  });

  it('signs out when the server ended the login', async () => {
    auth.endLogin();
    await expect(authorizedRequest('/a')).rejects.toThrow('Your sign-in has expired');
    expect(getAccountState()).toEqual({ status: 'signed-out', expired: true });
    expect(mockStore.size).toBe(0);
  });

  it('stays signed in while offline', async () => {
    auth.expireAccess();
    auth.offline = true;
    await expect(authorizedRequest('/a')).rejects.toThrow(OfflineError);
    expect(getAccountState()).toEqual(signedIn);
    auth.offline = false;
    await expect(authorizedRequest('/a')).resolves.toEqual({ ok: '/a' });
  });

  it('signs out on this phone even without a connection', async () => {
    auth.offline = true;
    await signOut();
    expect(getAccountState()).toEqual({ status: 'signed-out', expired: false });
    expect(mockStore.size).toBe(0);
  });

  it('deletes the account and forgets the sign-in', async () => {
    auth.expireAccess();
    await deleteAccount('right password');
    expect(auth.fetch).toHaveBeenLastCalledWith(
      'https://api.test/me',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(getAccountState()).toEqual({ status: 'signed-out', expired: false });
    expect(mockStore.size).toBe(0);
  });

  it('stays signed in when the account could not be deleted', async () => {
    await expect(deleteAccount('wrong')).rejects.toThrow('Nothing was deleted');
    auth.offline = true;
    await expect(deleteAccount('right password')).rejects.toThrow(OfflineError);
    expect(getAccountState()).toEqual(signedIn);
    expect(mockStore.size).toBe(1);
  });

  it('does not come back to life when signing out during a renewal', async () => {
    auth.expireAccess();
    const pending = authorizedRequest('/a').catch((error) => error);
    await signOut();
    expect(await pending).toBeInstanceOf(ApiError);
    expect(getAccountState()).toEqual({ status: 'signed-out', expired: false });
    expect(mockStore.size).toBe(0);
  });
});

describe('request', () => {
  it('keeps the messages per field', async () => {
    const body = { message: 'Enter an email.', errors: { email: 'Enter an email.' } };
    global.fetch = jest.fn(async () => ({
      status: 422,
      text: async () => JSON.stringify(body),
    })) as unknown as typeof fetch;
    await expect(request('/x')).rejects.toMatchObject({ status: 422, fieldErrors: body.errors });
  });

  it('has a readable message when the answer is not from the API', async () => {
    global.fetch = jest.fn(async () => ({
      status: 502,
      text: async () => '<html>Bad gateway</html>',
    })) as unknown as typeof fetch;
    await expect(request('/x')).rejects.toThrow('Something went wrong on the server');
  });

  it('gives up on a server that never answers', async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn(
      (_: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    ) as unknown as typeof fetch;
    const pending = expect(request('/x')).rejects.toThrow(OfflineError);
    jest.advanceTimersByTime(20_000);
    await pending;
    jest.useRealTimers();
  });
});
