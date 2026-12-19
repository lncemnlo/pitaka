/**
 * A server for the sync tests. By default a small in-memory copy of the API's rules. With
 * PITAKA_E2E_API_URL set, the same tests run against the real API instead (CI does both), which
 * keeps the copy honest.
 */
import { randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';

import { ApiError } from '@/features/account/api';
import type { SyncApi } from '@/features/sync/sync-engine';
import { SYNCED_NAMES, type SyncedTable } from '@/features/sync/wire';

type Wire = Record<string, unknown> & { id: string };
export type TestServer = { accountId: string; api: SyncApi };

const REAL_URL = process.env.PITAKA_E2E_API_URL;
export const usesRealApi = Boolean(REAL_URL);

export async function createSyncServer(): Promise<TestServer> {
  return REAL_URL ? realServer(REAL_URL) : fakeServer();
}

let accounts = 0;

function fakeServer(): TestServer {
  let rev = 0;
  const rows = new Map<string, { name: SyncedTable; rev: number; record: Wire }>();
  const api: SyncApi = async (path, options) => {
    const url = new URL(path, 'http://fake');
    if (url.pathname === '/sync/pull') {
      const since = Number(url.searchParams.get('since'));
      if (since > rev) {
        throw new ApiError(409, 'This device is ahead of the server. Start over from 0.');
      }
      const found = [...rows.values()].filter((r) => r.rev > since).sort((a, b) => a.rev - b.rev);
      const page = found.slice(0, 500);
      const more = found.length > page.length;
      const lists = SYNCED_NAMES.map((name) => [
        name,
        page.filter((r) => r.name === name).map((r) => r.record),
      ]);
      const cursor = more ? page[page.length - 1].rev : rev;
      return { ...Object.fromEntries(lists), cursor, has_more: more };
    }
    const body = JSON.parse(JSON.stringify(options?.body)) as { since: number } & Record<
      SyncedTable,
      Wire[]
    >;
    if (body.since !== rev) {
      throw new ApiError(409, 'Another device has newer changes. Pull them first.');
    }
    const sent = SYNCED_NAMES.flatMap((name) => body[name].map((record) => ({ name, record })));
    const known = (id: unknown) =>
      id === null || rows.has(id as string) || sent.some(({ record }) => record.id === id);
    for (const { record } of sent) {
      for (const key of ['wallet_id', 'to_wallet_id', 'category_id']) {
        if (key in record && !known(record[key])) {
          throw new ApiError(422, 'Something here uses a wallet or category not sent yet.');
        }
      }
    }
    if (sent.length > 500) {
      throw new ApiError(422, 'Send at most 500 records at a time.');
    }
    for (const { name, record } of sent) {
      rows.set(record.id, { name, rev: ++rev, record });
    }
    return { cursor: rev };
  };
  return { accountId: `account-${++accounts}`, api };
}

async function realServer(url: string): Promise<TestServer> {
  const address = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join('.')}`;
  async function call(path: string, method: string, body?: unknown, token?: string) {
    const headers = {
      'Content-Type': 'application/json',
      // The API allows 10 new accounts an hour per address. It believes this only from localhost.
      'X-Forwarded-For': address,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    // Not fetch: the Jest preset for React Native replaces it with a stub.
    const { status, text } = await new Promise<{ status: number; text: string }>(
      (resolve, reject) => {
        const outgoing = httpRequest(`${url}${path}`, { method, headers }, (response) => {
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () =>
            resolve({
              status: response.statusCode ?? 0,
              text: Buffer.concat(chunks).toString('utf8'),
            }),
          );
        });
        outgoing.on('error', reject);
        outgoing.end(body === undefined ? undefined : JSON.stringify(body));
      },
    );
    const data = JSON.parse(text);
    if (status >= 300) {
      throw new ApiError(status, `${data.message} ${JSON.stringify(data.errors ?? {})}`);
    }
    return data;
  }
  const account = {
    email: `sync-${randomUUID()}@example.com`,
    password: 'only-for-this-test-run',
  };
  const user = await call('/auth/register', 'POST', account);
  const { access_token: token } = await call('/auth/login', 'POST', account);
  return {
    accountId: user.id,
    api: (path, options) => call(path, options?.method ?? 'GET', options?.body, token),
  };
}
