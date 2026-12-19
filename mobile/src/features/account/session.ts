/**
 * The signed-in account: sign in, sign out, and calls that need an access token.
 * Screens read it with `useAccount()`.
 */
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

import { ApiError, request } from './api';
import { clearSession, loadSession, saveSession, type SavedSession } from './token-store';

export type Account = { userId: string; email: string };
export type AccountState =
  | { status: 'loading' }
  | { status: 'signed-out'; expired: boolean }
  | { status: 'signed-in'; account: Account };

const tokensSchema = z.object({ access_token: z.string(), refresh_token: z.string() });
const userSchema = z.object({ id: z.string(), email: z.string() });

let state: AccountState = { status: 'loading' };
let saved: SavedSession | null = null;
let accessToken: string | null = null;
let refreshing: Promise<string> | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setState(next: AccountState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export function getAccountState(): AccountState {
  return state;
}

export function subscribeToAccount(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribeToAccount, getAccountState, getAccountState);
}

/** Read the stored sign-in. Safe to call more than once. */
export function loadAccount(): Promise<void> {
  loading ??= loadSession().then((session) => {
    // Someone may have signed in while the phone was still answering.
    if (state.status === 'loading') {
      saved = session;
      setState(session ? signedIn(session) : { status: 'signed-out', expired: false });
    }
  });
  return loading;
}

function signedIn({ userId, email }: SavedSession): AccountState {
  return { status: 'signed-in', account: { userId, email } };
}

export async function signIn(email: string, password: string): Promise<void> {
  const body = { email, password };
  const tokens = tokensSchema.parse(await request('/auth/login', { method: 'POST', body }));
  const user = userSchema.parse(await request('/me', { accessToken: tokens.access_token }));
  const session = { userId: user.id, email: user.email, refreshToken: tokens.refresh_token };
  await saveSession(session);
  saved = session;
  accessToken = tokens.access_token;
  refreshing = null;
  setState(signedIn(session));
}

export async function createAccount(email: string, password: string): Promise<void> {
  await request('/auth/register', { method: 'POST', body: { email, password } });
  await signIn(email, password);
}

async function forget(expired: boolean): Promise<void> {
  saved = null;
  accessToken = null;
  refreshing = null;
  setState({ status: 'signed-out', expired });
  await clearSession();
}

/** Works offline too. The data on the phone stays. */
export async function signOut(): Promise<void> {
  const refreshToken = saved?.refreshToken;
  await forget(false);
  if (refreshToken) {
    // Tell the server as well if it can be reached; otherwise the token simply expires.
    const body = { refresh_token: refreshToken };
    await request('/auth/logout', { method: 'POST', body }).catch(() => undefined);
  }
}

/** Swap the refresh token for a new pair. It works once, so simultaneous callers share one swap. */
function refresh(): Promise<string> {
  if (refreshing) {
    return refreshing;
  }
  const session = saved;
  if (!session) {
    return Promise.reject(new ApiError(401, 'Sign in to continue.'));
  }
  const attempt = (async () => {
    try {
      const body = { refresh_token: session.refreshToken };
      const tokens = tokensSchema.parse(await request('/auth/refresh', { method: 'POST', body }));
      if (saved !== session) {
        throw new ApiError(401, 'Sign in to continue.'); // signed out while waiting
      }
      const next = { ...session, refreshToken: tokens.refresh_token };
      // In memory first: the old one is already spent, even if the phone can't save the new one.
      saved = next;
      accessToken = tokens.access_token;
      await saveSession(next);
      if (saved !== next) {
        await clearSession(); // signed out while saving
      }
      return tokens.access_token;
    } catch (error) {
      // Only a clear "no" ends the sign-in. Being offline doesn't.
      if (error instanceof ApiError && error.status === 401 && saved === session) {
        await forget(true);
      }
      throw error;
    }
  })();
  refreshing = attempt;
  const done = () => {
    if (refreshing === attempt) {
      refreshing = null;
    }
  };
  attempt.then(done, done);
  return attempt;
}

/** A request as the signed-in user. Renews the access token when it has run out. */
export async function authorizedRequest(
  path: string,
  options: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown } = {},
): Promise<unknown> {
  const token = accessToken ?? (await refresh());
  try {
    return await request(path, { ...options, accessToken: token });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      throw error;
    }
  }
  // Another call may have renewed it while this one was waiting for its answer.
  const renewed = accessToken && accessToken !== token ? accessToken : await refresh();
  return request(path, { ...options, accessToken: renewed });
}

/**
 * Delete the account and everything the server stores for it. The data on the phone stays.
 * Throws, and changes nothing, when the password is wrong.
 */
export async function deleteAccount(password: string): Promise<void> {
  await authorizedRequest('/me', { method: 'DELETE', body: { password } });
  await forget(false);
}

/** Tests only: start from a freshly opened app. */
export function resetAccountForTests(): void {
  state = { status: 'loading' };
  saved = null;
  accessToken = null;
  refreshing = null;
  loading = null;
}
