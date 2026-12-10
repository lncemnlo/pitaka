import { versionLabel } from '../version';

describe('versionLabel', () => {
  it('formats a version', () => {
    expect(versionLabel('1.2.3')).toBe('Version 1.2.3');
  });

  it('trims whitespace', () => {
    expect(versionLabel(' 1.0.0 ')).toBe('Version 1.0.0');
  });

  it('falls back to unknown when missing or blank', () => {
    expect(versionLabel()).toBe('Version unknown');
    expect(versionLabel(undefined)).toBe('Version unknown');
    expect(versionLabel('')).toBe('Version unknown');
    expect(versionLabel('   ')).toBe('Version unknown');
  });
});
