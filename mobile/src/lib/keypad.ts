/**
 * Logic for the Quick add keypad. The amount is kept as the string the user typed
 * ("189", "189.5") and turned into centavos with parsePesoInput, never via floats.
 */
import { MAX_AMOUNT_CENTAVOS, parsePesoInput } from './money';

export type KeypadKey =
  '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | '.' | 'back';

export const KEYPAD_LAYOUT: readonly KeypadKey[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '.',
  '0',
  'back',
];

/** Apply one key press. Returns the unchanged input when the key would make it invalid. */
export function applyKey(input: string, key: KeypadKey): string {
  if (key === 'back') {
    return input.slice(0, -1);
  }

  const [whole, fraction] = input.split('.');
  const hasDot = input.includes('.');

  if (key === '.') {
    if (hasDot) {
      return input;
    }
    return input === '' ? '0.' : `${input}.`;
  }

  if (hasDot && (fraction ?? '').length + key.length > 2) {
    return input; // at most 2 decimals
  }

  let next: string;
  if (!hasDot && whole === '0') {
    next = key === '00' ? '0' : key; // no leading zeros
  } else if (input === '' && key === '00') {
    next = '0';
  } else {
    next = input + key;
  }

  const centavos = parsePesoInput(next);
  if (centavos === null || centavos > MAX_AMOUNT_CENTAVOS) {
    return input;
  }
  return next;
}

/** Centavos for the current input; 0 when empty. */
export function inputToCentavos(input: string): number {
  return parsePesoInput(input === '' ? '0' : input) ?? 0;
}

/** Group the whole part for display while typing: "12345.5" → "12,345.5". */
export function displayInput(input: string): string {
  if (input === '') {
    return '0';
  }
  const [whole, fraction] = input.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return input.includes('.') ? `${grouped}.${fraction}` : grouped;
}
