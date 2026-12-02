import { dayKey } from './dates';

export type CsvRow = {
  date: number;
  type: 'expense' | 'income' | 'transfer';
  amountCentavos: number;
  wallet: string;
  category: string;
  note: string;
};

const HEADER = 'Date,Type,Amount,Wallet,Category,Note';

/** Integer centavos -> plain pesos, e.g. 12550 -> "125.50", -5 -> "-0.05". */
function formatAmount(c: number): string {
  if (!Number.isSafeInteger(c)) {
    throw new Error(`Amount must be an integer number of centavos: ${c}`);
  }
  const abs = Math.abs(c);
  const pesos = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, '0');
  return `${c < 0 ? '-' : ''}${pesos}.${cents}`;
}

/** Formula-injection guard first, then RFC 4180 quoting. */
function escapeField(s: string): string {
  const guarded = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export function toCsv(rows: CsvRow[]): string {
  const lines = rows.map((r) =>
    [
      dayKey(r.date),
      r.type,
      formatAmount(r.amountCentavos),
      escapeField(r.wallet),
      escapeField(r.category),
      escapeField(r.note),
    ].join(','),
  );
  return [HEADER, ...lines].join('\r\n');
}
