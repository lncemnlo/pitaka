/**
 * Tiny change feed. Every repository write announces which table changed, and
 * `useDbQuery` re-runs queries that read that table. Works the same on Android, web and in tests.
 */
export type TableName =
  'wallets' | 'categories' | 'transactions' | 'budgets' | 'bills' | 'settings';

type Listener = (tables: readonly TableName[]) => void;

const listeners = new Set<Listener>();

export function emitChange(...tables: TableName[]): void {
  for (const listener of listeners) {
    listener(tables);
  }
}

export function subscribeToChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
