import { applyKey, displayInput, inputToCentavos, type KeypadKey } from '../keypad';

function press(...keys: KeypadKey[]): string {
  return keys.reduce((input, key) => applyKey(input, key), '');
}

describe('applyKey', () => {
  it('builds an amount digit by digit', () => {
    expect(press('1', '8', '9')).toBe('189');
    expect(press('1', '8', '9', '.', '5', '0')).toBe('189.50');
  });

  it('allows at most two decimals', () => {
    expect(press('1', '.', '2', '3', '4')).toBe('1.23');
    expect(press('1', '.', '2', '00')).toBe('1.2');
  });

  it('allows only one decimal point and starts "." as "0."', () => {
    expect(press('.', '5')).toBe('0.5');
    expect(press('1', '.', '.', '5')).toBe('1.5');
  });

  it('does not allow leading zeros', () => {
    expect(press('0', '0', '7')).toBe('7');
    expect(press('00')).toBe('0');
    expect(press('0', '.', '0', '5')).toBe('0.05');
  });

  it('appends 00 for quick round amounts', () => {
    expect(press('5', '00')).toBe('500');
  });

  it('stops at the app maximum of ₱10,000,000', () => {
    const max = press('1', '0', '0', '0', '0', '0', '0', '0');
    expect(max).toBe('10000000');
    expect(applyKey(max, '0')).toBe(max);
    expect(applyKey(max, '.')).toBe('10000000.');
    expect(applyKey('10000000.', '1')).toBe('10000000.');
  });

  it('deletes with backspace', () => {
    expect(press('1', '2', 'back')).toBe('1');
    expect(press('back')).toBe('');
  });
});

describe('helpers', () => {
  it('converts the input to centavos', () => {
    expect(inputToCentavos('')).toBe(0);
    expect(inputToCentavos('189.5')).toBe(18950);
    expect(inputToCentavos('0.')).toBe(0);
  });

  it('groups thousands for display while typing', () => {
    expect(displayInput('')).toBe('0');
    expect(displayInput('12345')).toBe('12,345');
    expect(displayInput('12345.5')).toBe('12,345.5');
    expect(displayInput('1000.')).toBe('1,000.');
  });
});
