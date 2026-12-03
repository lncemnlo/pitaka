import { aliasedTable, and, asc, eq, gte, isNull, lt } from 'drizzle-orm';

import { categories, transactions, wallets } from '@/db/schema';
import type { Db } from '@/db/types';
import { toCsv, type CsvRow } from '@/lib/csv';
import { ValidationError } from '@/lib/errors';

const toWallets = aliasedTable(wallets, 'to_wallets');

type ExportQueryRow = {
  type: CsvRow['type'];
  amountCentavos: number;
  note: string | null;
  occurredAt: number;
  walletName: string;
  toWalletName: string | null;
  categoryName: string | null;
};

/**
 * Non-deleted transactions with from <= occurred_at < to, oldest first, as CSV rows.
 * Archived or deleted wallets and categories keep their names: exports are history.
 */
export function exportRows(db: Db, from: number, to: number): CsvRow[] {
  if (from >= to) {
    throw new ValidationError('The end of the range must be after the start');
  }
  const rows: ExportQueryRow[] = db
    .select({
      type: transactions.type,
      amountCentavos: transactions.amountCentavos,
      note: transactions.note,
      occurredAt: transactions.occurredAt,
      walletName: wallets.name,
      toWalletName: toWallets.name,
      categoryName: categories.name,
    })
    .from(transactions)
    .innerJoin(wallets, eq(wallets.id, transactions.walletId))
    .leftJoin(toWallets, eq(toWallets.id, transactions.toWalletId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(
      and(
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, from),
        lt(transactions.occurredAt, to),
      ),
    )
    .orderBy(asc(transactions.occurredAt), asc(transactions.createdAt), asc(transactions.id))
    .all();

  return rows.map((r) => ({
    date: r.occurredAt,
    type: r.type,
    amountCentavos: r.amountCentavos,
    wallet: r.type === 'transfer' ? `${r.walletName} to ${r.toWalletName}` : r.walletName,
    category: r.categoryName ?? '',
    note: r.note ?? '',
  }));
}

export function exportCsv(db: Db, from: number, to: number): string {
  return toCsv(exportRows(db, from, to));
}
