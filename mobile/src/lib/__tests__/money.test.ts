import {
  centavosToInput,
  formatPeso,
  MAX_AMOUNT_CENTAVOS,
  parsePesoInput,
  splitPeso,
} from '../money';

describe('parsePesoInput', () => {
  it.each([
    ['125.50', 12550],
    ['125.5', 12550],
    ['125.', 12500],
    ['125', 12500],
    ['0', 0],
    ['0.01', 1],
    ['1,234.56', 123456],
    ['₱ 1,234', 123400],
    ['PHP100', 10000],
    ['  25  ', 2500],
    ['10000000', MAX_AMOUNT_CENTAVOS],
  ])('parses %p as %i centavos', (input, expected) => {
    expect(parsePesoInput(input)).toBe(expected);
  });

  it.each([
    [''],
    ['abc'],
    ['-5'],
    ['1.234'],
    ['1.2.3'],
    ['.50'],
    ['1e5'],
    ['10000000.01'],
    ['99999999999999999999'],
  ])('rejects %p', (input) => {
    expect(parsePesoInput(input)).toBeNull();
  });

  it('avoids floating-point errors that Number() * 100 would cause', () => {
    // 0.29 * 100 === 28.999999999999996 in JavaScript.
    expect(parsePesoInput('0.29')).toBe(29);
    expect(parsePesoInput('1.15')).toBe(115);
  });
});

describe('formatPeso', () => {
  it.each([
    [0, '₱0.00'],
    [5, '₱0.05'],
    [18900, '₱189.00'],
    [123450, '₱1,234.50'],
    [2485050, '₱24,850.50'],
    [MAX_AMOUNT_CENTAVOS, '₱10,000,000.00'],
  ])('formats %i as %p', (centavos, expected) => {
    expect(formatPeso(centavos)).toBe(expected);
  });

  it('uses a real minus sign for negative amounts', () => {
    expect(formatPeso(-18900)).toBe('−₱189.00');
  });

  it('adds a plus sign when asked', () => {
    expect(formatPeso(600000, { sign: 'always' })).toBe('+₱6,000.00');
    expect(formatPeso(0, { sign: 'always' })).toBe('₱0.00');
  });

  it('can drop the sign', () => {
    expect(formatPeso(-18900, { sign: 'never' })).toBe('₱189.00');
  });

  it('rejects non-integer centavos', () => {
    expect(() => formatPeso(1.5)).toThrow();
  });
});

describe('splitPeso', () => {
  it('splits pesos and centavos for display', () => {
    expect(splitPeso(2485050)).toEqual({ sign: '', pesos: '24,850', centavos: '50' });
    expect(splitPeso(-7)).toEqual({ sign: '-', pesos: '0', centavos: '07' });
  });
});

describe('centavosToInput', () => {
  it('round-trips with parsePesoInput', () => {
    for (const c of [1, 50, 12550, 123456, MAX_AMOUNT_CENTAVOS]) {
      expect(parsePesoInput(centavosToInput(c))).toBe(c);
    }
  });

  it('returns an empty string for zero so the field shows its placeholder', () => {
    expect(centavosToInput(0)).toBe('');
  });
});
