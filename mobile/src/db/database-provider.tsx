import type { ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import migrations from '../../drizzle/migrations';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

import { openAppDatabase } from './client';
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

/** Opens the database, applies pending migrations and first-run data, then shows the app. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    opened?: Awaited<ReturnType<typeof openAppDatabase>>;
    error?: Error;
  }>({});

  useEffect(() => {
    openAppDatabase().then(
      (opened) => setState({ opened }),
      (error: Error) => setState({ error }),
    );
  }, []);

  if (state.error) {
    return <Failure error={state.error} />;
  }
  if (!state.opened) {
    return <Loading />;
  }
  return (
    <Migrated db={state.opened.db} expoDb={state.opened.expoDb}>
      {children}
    </Migrated>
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
