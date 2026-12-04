/**
 * @jest-environment node
 */
import { WALLET_TYPES } from '@/db/schema';
import { contrastRatio } from '@/theme/contrast';
import { walletInputSchema } from '../wallet-repo';
import { WALLET_COLOR_KEYS, WALLET_ICONS } from '../wallet-options';
import {
  getPreset,
  PRESET_INK,
  resolveWalletLook,
  searchPresets,
  WALLET_PRESET_GROUPS,
  WALLET_PRESETS,
} from '../wallet-presets';

describe('preset brand styles', () => {
  const HEX = /^#[0-9A-Fa-f]{6}$/;

  it('has a valid gradient style on every preset', () => {
    for (const p of WALLET_PRESETS) {
      expect(p.style.from).toMatch(HEX);
      expect(p.style.to).toMatch(HEX);
      expect(['light', 'dark']).toContain(p.style.ink);
      if (p.style.accent !== undefined) {
        expect(p.style.accent).toMatch(HEX);
      }
    }
  });

  it('keeps the ink readable (4.5:1) on both gradient stops', () => {
    const failures: string[] = [];
    for (const p of WALLET_PRESETS) {
      const ink = PRESET_INK[p.style.ink];
      for (const stop of [p.style.from, p.style.to]) {
        if (contrastRatio(ink, stop) < 4.5) {
          failures.push(`${p.id} ${stop}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('credit cards share their bank style', () => {
    expect(getPreset('bdo-credit')?.style).toEqual(getPreset('bdo')?.style);
    expect(getPreset('maya-bank')?.style).toEqual(getPreset('maya')?.style);
  });

  it('resolves brand to the gradient, and unknown presets to graphite', () => {
    expect(resolveWalletLook('brand', 'gcash').brand).toEqual(getPreset('gcash')?.style);
    const missing = resolveWalletLook('brand', 'removed-later');
    expect(missing.brand).toBeNull();
    expect(missing.solid).toBe(resolveWalletLook('graphite', null).solid);
    expect(resolveWalletLook('wine', 'gcash').brand).toBeNull();
  });
});

describe('wallet presets', () => {
  it('has a valid type, colour and icon on every preset', () => {
    for (const p of WALLET_PRESETS) {
      expect(WALLET_TYPES).toContain(p.type);
      expect(WALLET_COLOR_KEYS).toContain(p.color);
      expect(WALLET_ICONS).toContain(p.icon);
    }
  });

  it('is accepted by the wallet schema as a new wallet', () => {
    for (const p of WALLET_PRESETS) {
      const result = walletInputSchema.safeParse({
        name: p.name,
        type: p.type,
        color: p.color,
        icon: p.icon,
        openingBalanceCentavos: 0,
      });
      expect(result.success).toBe(true);
      expect(
        walletInputSchema.safeParse({
          name: p.name,
          type: p.type,
          color: 'brand',
          icon: p.icon,
          presetId: p.id,
          openingBalanceCentavos: 0,
        }).success,
      ).toBe(true);
    }
  });

  it('has unique ids', () => {
    const ids = WALLET_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has unique names within each group', () => {
    for (const { presets } of WALLET_PRESET_GROUPS) {
      const names = presets.map((p) => p.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('has the three groups with the right types', () => {
    expect(WALLET_PRESET_GROUPS.map((g) => g.group)).toEqual([
      'E-wallets',
      'Banks & debit cards',
      'Credit cards',
    ]);
    const types = WALLET_PRESET_GROUPS.map((g) => new Set(g.presets.map((p) => p.type)));
    expect(types).toEqual([new Set(['ewallet']), new Set(['bank']), new Set(['credit'])]);
    expect(WALLET_PRESET_GROUPS.map((g) => g.presets.length)).toEqual([6, 18, 12]);
  });

  it('names credit cards like "BDO Credit Card"', () => {
    const credit = WALLET_PRESETS.filter((p) => p.type === 'credit');
    expect(credit.map((p) => p.name)).toContain('BDO Credit Card');
    expect(credit.every((p) => p.name.endsWith('Credit Card'))).toBe(true);
    expect(credit.every((p) => p.name.length <= 40)).toBe(true);
  });
});

describe('searchPresets', () => {
  it('ignores case', () => {
    const names = searchPresets('gcash').map((p) => p.name);
    expect(names).toEqual(['GCash']);
    expect(searchPresets('GCASH')).toEqual(searchPresets('gcash'));
  });

  it('matches across groups', () => {
    expect(searchPresets('Security').map((p) => p.name)).toEqual([
      'Security Bank',
      'Security Bank Credit Card',
    ]);
  });

  it('ignores spaces in the query and the name', () => {
    expect(searchPresets('security bank').length).toBe(2);
    expect(searchPresets('  go tyme ').map((p) => p.name)).toEqual(['GoTyme Bank']);
  });

  it('returns everything for an empty or blank query', () => {
    expect(searchPresets('')).toEqual(WALLET_PRESETS);
    expect(searchPresets('   ')).toEqual(WALLET_PRESETS);
  });

  it('returns nothing when nothing matches', () => {
    expect(searchPresets('zzzz')).toEqual([]);
  });
});
