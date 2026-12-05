import { useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { useDbKind, useReloadDatabase } from '@/db/database-provider';
import { enterDemoMode, exitDemoMode } from '@/features/demo/demo-mode';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/theme/theme-context';

export default function DemoModeScreen() {
  const { colors } = useTheme();
  const isDemo = useDbKind() === 'demo';
  const reload = useReloadDatabase();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (busy) {
      return;
    }
    setConfirming(false);
    setBusy(true);
    setError(null);
    try {
      if (isDemo) {
        await exitDemoMode();
      } else {
        await enterDemoMode();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
      return;
    }
    // Reloading remounts the whole tree, so nothing may touch this screen's state after it.
    reload();
    goBackOr('/');
  }

  return (
    <Screen>
      <AppText tone="textSecondary">
        Demo mode loads one sample month into a separate database so you can look around Pitaka.
      </AppText>
      <AppText tone="textSecondary">
        Your real data is not touched while demo mode is on. Turning it off deletes the sample data
        and brings your real data back.
      </AppText>
      {error ? (
        <AppText tone="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      {busy ? (
        <ActivityIndicator
          color={colors.accent}
          accessibilityLabel={isDemo ? 'Turning off demo mode' : 'Turning on demo mode'}
          style={styles.spinner}
        />
      ) : null}
      <Button
        variant="primary"
        label={isDemo ? 'Turn off demo mode' : 'Turn on demo mode'}
        onPress={() => {
          if (!busy) {
            setConfirming(true);
          }
        }}
      />
      <ConfirmDialog
        visible={confirming}
        title={isDemo ? 'Turn off demo mode?' : 'Turn on demo mode?'}
        body={
          isDemo
            ? 'The sample data will be deleted and your real data will come back.'
            : 'Pitaka will open a separate database with a sample month. Your real data is not changed.'
        }
        confirmLabel={isDemo ? 'Turn off' : 'Turn on'}
        onConfirm={run}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  spinner: { alignSelf: 'center' },
});
