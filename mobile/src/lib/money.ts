/**
 * Money helpers. All amounts are integer centavos (₱125.50 → 12550). See docs/SPEC.md FR-01.
 * Parsing works on strings, never on floating-point numbers, so there are no rounding errors.
 */
import { MAX_AMOUNT_CENTAVOS } from '@/db/schema';

export { MAX_AMOUNT_CENTAVOS };

const MINUS = '−'; // "−", a real minus sign, which reads better than a hyphen.

/**
 * Parse what a person types ("1,234.5", "₱100", "  25 ") into centavos.
 * Returns null for anything that is not a non-negative amount with at most 2 decimals,
 * or that exceeds the app maximum.
 */
export function parsePesoInput(input: string): number | null {
  const cleaned = input.replace(/[₱,\s]/g, '').replace(/^PHP/i, '');
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) {
    return null;
  }
  const pesos = Number(match[1]);
  const decimals = (match[2] ?? '').padEnd(2, '0');
  const centavos = pesos * 100 + Number(decimals);
  if (!Number.isSafeInteger(centavos) || centavos > MAX_AMOUNT_CENTAVOS) {
    return null;
  }
  return centavos;
}

/** Group digits in threes: "1234567" → "1,234,567". */
function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export type PesoParts = { sign: '' | '-'; pesos: string; centavos: string };

/** Split centavos into display parts, e.g. 2485050 → { pesos: "24,850", centavos: "50" }. */
export function splitPeso(centavos: number): PesoParts {
  if (!Number.isSafeInteger(centavos)) {
    throw new Error(`Expected integer centavos, got ${centavos}`);
  }
  const abs = Math.abs(centavos);
  return {
    sign: centavos < 0 ? '-' : '',
    pesos: groupThousands(String(Math.floor(abs / 100))),
    centavos: String(abs % 100).padStart(2, '0'),
  };
}

type FormatOptions = {
  /** "auto": minus only when negative. "always": also "+" for positive. "never": no sign. */
  sign?: 'auto' | 'always' | 'never';
};

/** Format centavos for display: 123450 → "₱1,234.50", -18900 → "−₱189.00". */
export function formatPeso(centavos: number, { sign = 'auto' }: FormatOptions = {}): string {
  const parts = splitPeso(centavos);
  const body = `₱${parts.pesos}.${parts.centavos}`;
  if (sign === 'never') {
    return body;
  }
  if (parts.sign === '-') {
    return `${MINUS}${body}`;
  }
  if (sign === 'always' && centavos > 0) {
    return `+${body}`;
  }
  return body;
}

/** The text shown instead of an amount when amounts are hidden. */
export const HIDDEN_AMOUNT = '₱ •••••';

/** Centavos as a plain editable string for inputs: 12550 → "125.50", 0 → "". */
export function centavosToInput(centavos: number): string {
  if (centavos === 0) {
    return '';
  }
  const parts = splitPeso(centavos);
  return `${parts.pesos.replace(/,/g, '')}.${parts.centavos}`;
}
