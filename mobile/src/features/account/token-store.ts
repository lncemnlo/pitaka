import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

/** Who is signed in on this phone. The short-lived access token is never stored. */
const savedSchema = z.object({ userId: z.string(), email: z.string(), refreshToken: z.string() });
export type SavedSession = z.infer<typeof savedSchema>;

const KEY = 'pitaka.session';

/**
 * Android keeps this encrypted with a key from its Keystore. A browser has no such place, so the
 * web preview only remembers the sign-in until the page reloads.
 */
let webSession: string | null = null;

export async function loadSession(): Promise<SavedSession | null> {
  try {
    const text = Platform.OS === 'web' ? webSession : await SecureStore.getItemAsync(KEY);
    return text ? savedSchema.parse(JSON.parse(text)) : null;
  } catch {
    // Unreadable, e.g. restored from a backup onto a phone without the key. Sign in again.
    return null;
  }
}

export async function saveSession(session: SavedSession): Promise<void> {
  const text = JSON.stringify(session);
  if (Platform.OS === 'web') {
    webSession = text;
  } else {
    await SecureStore.setItemAsync(KEY, text);
  }
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === 'web') {
    webSession = null;
  } else {
    await SecureStore.deleteItemAsync(KEY);
  }
}
