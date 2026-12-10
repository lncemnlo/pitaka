/** "Version 1.0.0", or "Version unknown" when the app has no version to report. */
export function versionLabel(version?: string | null): string {
  const trimmed = version?.trim();
  return `Version ${trimmed ? trimmed : 'unknown'}`;
}
