import { contrastRatio, relativeLuminance } from '../contrast';
import { colors, walletCardColors } from '../tokens';

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

describe('contrastRatio', () => {
  it('matches the known black-on-white ratio', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('is the same in both directions', () => {
    expect(contrastRatio('#111413', '#B6F09C')).toBeCloseTo(contrastRatio('#B6F09C', '#111413'));
  });

  it('rejects colours that are not #RRGGBB', () => {
    expect(() => relativeLuminance('red')).toThrow();
  });
});

describe.each(['dark', 'light'] as const)('%s theme tokens meet WCAG AA', (mode) => {
  const t = colors[mode];

  it.each([
    ['textPrimary on bg', t.textPrimary, t.bg],
    ['textPrimary on surface', t.textPrimary, t.surface],
    ['textPrimary on surfaceRaised', t.textPrimary, t.surfaceRaised],
    ['textSecondary on bg', t.textSecondary, t.bg],
    ['textSecondary on surface', t.textSecondary, t.surface],
    ['textSecondary on surfaceRaised', t.textSecondary, t.surfaceRaised],
    ['accent on bg', t.accent, t.bg],
    ['accent on surface', t.accent, t.surface],
    ['onAccent on accent', t.onAccent, t.accent],
    ['warning on surface', t.warning, t.surface],
    ['danger on surface', t.danger, t.surface],
  ])('%s is at least 4.5:1 (body text)', (_label, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each([
    ['textMuted on bg', t.textMuted, t.bg],
    ['textMuted on surface', t.textMuted, t.surface],
  ])('%s is at least 3:1 (icons only, never text)', (_label, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });
});

describe('wallet card colours', () => {
  it.each(Object.entries(walletCardColors))('white text on %s is at least 4.5:1', (_name, hex) => {
    expect(contrastRatio('#FFFFFF', hex)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
