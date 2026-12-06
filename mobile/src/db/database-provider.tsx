import type { ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import migrations from '../../drizzle/migrations';

import { AppText } from '@/components/app-text';
import { getDemoFlagAsync } from '@/features/demo/demo-mode';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

import { closeAppDatabase, getDbKind, openAppDatabase, type DbKind } from './client';
import type * as schema from './schema';
import { seedDefaults } from './seed';
import type { Db } from './types';

function Loading() {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      <ActivityIndicator color={colors.accent} accessibilityLabel="Loading your data" />
    </View>
  );
}

function Failure({ error }: { error: Error }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      <AppText variant="heading">Couldn’t open your data</AppText>
      <AppText tone="textSecondary" style={styles.text}>
        {error.message}
      </AppText>
    </View>
  );
}

function Migrated({
  db,
  expoDb,
  children,
}: {
  db: Db;
  expoDb: ExpoSQLiteDatabase<typeof schema>;
  children: ReactNode;
}) {
  const { success, error } = useMigrations(expoDb, migrations);

  // Seed once migrations finish. seedDefaults is idempotent (guarded by a stored seed version),
  // so computing it here rather than in an effect is safe and avoids an extra render.
  const seed = useMemo<{ done: boolean; error: Error | null }>(() => {
    if (!success) {
      return { done: false, error: null };
    }
    try {
      seedDefaults(db);
      return { done: true, error: null };
    } catch (e) {
      return { done: false, error: e as Error };
    }
  }, [success, db]);

  const failure = error ?? seed.error;
  if (failure) {
    return <Failure error={failure} />;
  }
  if (!seed.done) {
    return <Loading />;
  }
  return <>{children}</>;
}

const DbKindContext = createContext<DbKind>('real');
const ReloadContext = createContext<() => void>(() => undefined);

/** Which database the app is on: 'demo' means sample data (show a banner). */
export function useDbKind(): DbKind {
  return useContext(DbKindContext);
}

/** Re-read the demo flag and reopen the matching database. Call after entering or exiting demo mode. */
export function useReloadDatabase(): () => void {
  return useContext(ReloadContext);
}

/** Opens the database, applies pending migrations and first-run data, then shows the app. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    opened?: Awaited<ReturnType<typeof openAppDatabase>>;
    kind?: DbKind;
    error?: Error;
  }>({});
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => {
    setState({});
    setGeneration((g) => g + 1);
  }, []);

  useEffect(() => {
    let kind: DbKind = 'real';
    // The flag lives outside both databases; a demo file without it is never opened.
    // Read it async: on web the sync read throws until SQLite's worker has loaded.
    getDemoFlagAsync()
      .then((demo) => {
        kind = demo ? 'demo' : 'real';
        // Switching closes the other database first (enterDemoMode/exitDemoMode do this); a
        // leftover connection of the other kind is closed here as a safety net.
        return getDbKind() === kind ? undefined : closeAppDatabase();
      })
      .then(() => openAppDatabase(kind))
      .then(
        (opened) => setState({ opened, kind }),
        (error: Error) => setState({ error }),
      );
  }, [generation]);

  if (state.error) {
    return <Failure error={state.error} />;
  }
  if (!state.opened || !state.kind) {
    return <Loading />;
  }
  return (
    <ReloadContext.Provider value={reload}>
      <DbKindContext.Provider value={state.kind}>
        {/* Keyed by kind so a switch remounts the whole tree on the new database. */}
        <Migrated key={state.kind} db={state.opened.db} expoDb={state.opened.expoDb}>
          {children}
        </Migrated>
      </DbKindContext.Provider>
    </ReloadContext.Provider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  text: { textAlign: 'center' },
});
