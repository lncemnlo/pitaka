import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import { useDbKind } from '@/db/database-provider';
import {
  BackupError,
  backupFileName,
  countTransactions,
  createBackup,
  readBackup,
  restoreBackup,
  transactionsIn,
  type Backup,
} from '@/features/backup/backup';
import { pickTextFile } from '@/features/backup/pick-file';
import { useAccount } from '@/features/account/session';
import { getSyncStatus } from '@/features/sync/sync-runner';
import { dayWords } from '@/lib/dates';
import { shareTextFile } from '@/lib/share-file';
import { spacing } from '@/theme/tokens';

const count = (n: number) => `${n} ${n === 1 ? 'transaction' : 'transactions'}`;

export default function BackupScreen() {
  const toast = useToast();
  const isDemo = useDbKind() === 'demo';
  const signedIn = useAccount().status === 'signed-in';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<{ backup: Backup; replaces: number } | null>(null);

  const run = async (work: () => Promise<void> | void) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(() => {
      const at = Date.now();
      return shareTextFile(backupFileName(at), createBackup(getDb(), at), {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Save your backup',
      });
    });

  const choose = () =>
    run(async () => {
      const text = await pickTextFile();
      if (text !== null) {
        setChosen({ backup: readBackup(text), replaces: countTransactions(getDb()) });
      }
    });

  const restore = (backup: Backup) => {
    setChosen(null);
    return run(() => {
      if (getSyncStatus().running) {
        throw new BackupError('Pitaka is syncing right now. Try again in a moment.');
      }
      restoreBackup(getDb(), backup);
      toast({ message: `Restored ${count(transactionsIn(backup))}` });
    });
  };

  if (isDemo) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Backup' }} />
        <AppText tone="textSecondary">
          Demo mode is showing sample data. Turn it off to back up or restore your own.
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Backup' }} />
      <View style={styles.block}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          Save a backup
        </AppText>
        <AppText tone="textSecondary">
          One file with all your wallets, categories, transactions, budgets and bills. Keep it
          somewhere other than this phone, such as Google Drive or your email.
        </AppText>
        <AppText tone="textSecondary">
          The file is not locked with a password, so anyone who opens it can read it.
        </AppText>
        <Button label="Save backup" icon="download-outline" variant="primary" onPress={save} />
      </View>

      {error ? (
        <AppText tone="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      <View style={styles.block}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          Restore a backup
        </AppText>
        <AppText tone="textSecondary">
          Replaces everything on this phone with what is in the file. You can check the file before
          anything changes.
        </AppText>
        {signedIn ? (
          <AppText tone="textSecondary">
            The next sync then adds anything newer from your account.
          </AppText>
        ) : null}
        <Button label="Choose a backup file" icon="folder-open-outline" onPress={choose} />
      </View>

      <ConfirmDialog
        visible={chosen !== null}
        title="Replace everything on this phone?"
        body={
          chosen
            ? `The backup from ${dayWords(chosen.backup.createdAt)} has ${count(transactionsIn(chosen.backup))}. This phone has ${count(chosen.replaces)}, which will be replaced. This can't be undone.`
            : ''
        }
        confirmLabel="Replace"
        destructive
        onConfirm={() => chosen && void restore(chosen.backup)}
        onCancel={() => setChosen(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm, marginBottom: spacing.lg },
});
