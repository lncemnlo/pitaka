import * as Crypto from 'expo-crypto';

/** New UUID for a row. Generated on the phone so rows can be created offline and synced later. */
export function newId(): string {
  return Crypto.randomUUID();
}

/** Current time in epoch milliseconds. Wrapped so tests can control it with fake timers. */
export function now(): number {
  return Date.now();
}
