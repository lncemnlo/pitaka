import { useEffect, useMemo, useState } from 'react';

import { subscribeToChanges, type TableName } from './changes';
import { getDb } from './client';
import type { Db } from './types';

/**
 * Run a synchronous query and re-run it whenever one of `tables` changes.
 * `key` identifies the query's inputs (e.g. an id); change it to re-run with new inputs.
 */
export function useDbQuery<T>(query: (db: Db) => T, tables: readonly TableName[], key = ''): T {
  const [version, setVersion] = useState(0);
  const tableKey = tables.join(',');

  useEffect(() => {
    const watched = tableKey.split(',');
    return subscribeToChanges((changed) => {
      if (changed.some((table) => watched.includes(table))) {
        setVersion((v) => v + 1);
      }
    });
  }, [tableKey]);

  // `query` is usually an inline function; re-running on version/key changes is intended.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => query(getDb()), [version, key, tableKey]);
}
