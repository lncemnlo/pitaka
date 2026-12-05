import { LOCK_AFTER_MS, shouldLockOnResume, shouldStartLocked } from '../lock-timer';

describe('shouldLockOnResume', () => {
  const start = 1_000_000;

  it('is 60 seconds', () => {
    expect(LOCK_AFTER_MS).toBe(60_000);
  });

  it('never locks when the setting is off', () => {
    expect(shouldLockOnResume(false, start, start + 10 * 60_000)).toBe(false);
  });

  it('does not lock after 59 seconds', () => {
    expect(shouldLockOnResume(true, start, start + 59_000)).toBe(false);
  });

  it('locks at exactly 60 seconds', () => {
    expect(shouldLockOnResume(true, start, start + 60_000)).toBe(true);
  });

  it('locks after longer than 60 seconds', () => {
    expect(shouldLockOnResume(true, start, start + 5 * 60_000)).toBe(true);
  });

  it('does not lock when the app was never backgrounded', () => {
    expect(shouldLockOnResume(true, null, start)).toBe(false);
  });
});

describe('shouldStartLocked', () => {
  it('starts locked only with the lock on', () => {
    expect(shouldStartLocked(true)).toBe(true);
    expect(shouldStartLocked(false)).toBe(false);
  });
});
