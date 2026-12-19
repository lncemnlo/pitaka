/** Talks to the Pitaka API (api/). Every call either returns data or throws one of the two errors below. */
import { z } from 'zod';

/** Give up on a request after this long, so a dead connection doesn't leave a spinner forever. */
export const TIMEOUT_MS = 20_000;

/** The server answered, and the answer is no. `message` is written for the user. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** No answer: no signal, server down, or too slow. Worth trying again later. */
export class OfflineError extends Error {
  constructor() {
    super('Can’t reach the server. Check your connection and try again.');
    this.name = 'OfflineError';
  }
}

/**
 * Where the API is. Set EXPO_PUBLIC_API_URL when building; without it Pitaka is the offline-only
 * app and everything about accounts stays hidden.
 */
export function apiUrl(): string | null {
  return process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || null;
}

type Options = { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; accessToken?: string };

const errorSchema = z.object({
  message: z.string(),
  errors: z.record(z.string(), z.string()).optional(),
});

export async function request(path: string, options: Options = {}): Promise<unknown> {
  const { method = 'GET', body, accessToken } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let status: number;
  let text: string;
  try {
    const response = await fetch(`${apiUrl()}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    status = response.status;
    text = await response.text();
  } catch {
    throw new OfflineError();
  } finally {
    clearTimeout(timer);
  }

  const data = parseJson(text);
  if (status >= 200 && status < 300) {
    return data;
  }
  const error = errorSchema.safeParse(data);
  // A proxy or a crash answers with a page, not our error shape.
  throw error.success
    ? new ApiError(status, error.data.message, error.data.errors)
    : new ApiError(status, 'Something went wrong on the server. Try again later.');
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
