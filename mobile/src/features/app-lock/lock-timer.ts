/** App lock timing (FR-13): pure, so it can be tested without a clock or a phone. */

/** How long the app may stay in the background before it asks to unlock again. */
export const LOCK_AFTER_MS = 60_000;

/**
 * Whether coming back to the foreground should lock the app. `backgroundedAt` is when the app
 * went to the background (null if it never did since the last check, e.g. a launch).
 */
export function shouldLockOnResume(
  enabled: boolean,
  backgroundedAt: number | null,
  now: number,
): boolean {
  if (!enabled || backgroundedAt === null) {
    return false;
  }
  return now - backgroundedAt >= LOCK_AFTER_MS;
}

/** A launch with the lock on starts locked. */
export function shouldStartLocked(enabled: boolean): boolean {
  return enabled;
}
