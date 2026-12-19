import { Stack } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import { useDbKind } from '@/db/database-provider';
import { getSetting, SETTING_KEYS } from '@/db/settings-repo';
import { useDbQuery } from '@/db/use-db-query';
import { signOut, useAccount, type Account } from '@/features/account/session';
import { DeleteAccount } from '@/features/account/delete-account';
import { SignInForm } from '@/features/account/sign-in-form';
import { releaseFromAccount } from '@/features/sync/sync-engine';
import { belongsToAnotherAccount, requestSync, useSyncStatus } from '@/features/sync/sync-runner';
import { syncStatusText } from '@/features/sync/sync-status-text';

export default function AccountScreen() {
  const isDemo = useDbKind() === 'demo';
  const state = useAccount();

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Account and sync' }} />
      {isDemo ? (
        <AppText tone="textSecondary">
          Demo mode is on. Turn it off to use your account: sample data is never synced.
        </AppText>
      ) : state.status === 'signed-in' ? (
        <SignedIn key={state.account.userId} account={state.account} />
      ) : state.status === 'signed-out' ? (
        <>
          {state.expired ? (
            <AppText tone="danger" accessibilityRole="alert">
              Your sign-in has expired. Sign in again to keep syncing.
            </AppText>
          ) : null}
          <AppText tone="textSecondary">
            An account is optional. With one, your wallets, transactions, budgets and bills are
            copied to the Pitaka server and kept the same on every phone you sign in to.
          </AppText>
          <SignInForm />
        </>
      ) : null}
    </Screen>
  );
}

function SignedIn({ account }: { account: Account }) {
  const sync = useSyncStatus();
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const otherAccount = useDbQuery(
    (db) => belongsToAnotherAccount(db, account.userId),
    ['settings'],
    account.userId,
  );
  const lastSyncedAt = useDbQuery(
    (db) => Number(getSetting(db, SETTING_KEYS.lastSyncedAt) ?? 0),
    ['settings'],
  );

  return (
    <>
      <AppText tone="textSecondary">Signed in as</AppText>
      <AppText variant="heading">{account.email}</AppText>
      {otherAccount ? (
        <>
          <AppText>
            This phone’s data was synced with a different account. Add it to this account as well?
            Nothing is synced until you choose.
          </AppText>
          <Button
            variant="primary"
            label="Add this phone’s data"
            onPress={() => {
              releaseFromAccount(getDb());
              void requestSync(getDb());
            }}
          />
        </>
      ) : (
        <>
          <AppText tone={sync.error ? 'danger' : 'textSecondary'} accessibilityLiveRegion="polite">
            {syncStatusText(sync, lastSyncedAt)}
          </AppText>
          <Button
            variant="primary"
            label="Sync now"
            icon="sync-outline"
            onPress={() => void requestSync(getDb())}
          />
        </>
      )}
      <Button label="Sign out" onPress={() => setConfirming(true)} />
      <ConfirmDialog
        visible={confirming}
        title="Sign out?"
        body="Your data stays on this phone, but changes stop syncing until you sign in again."
        confirmLabel="Sign out"
        onConfirm={() => {
          setConfirming(false);
          void signOut();
        }}
        onCancel={() => setConfirming(false)}
      />
      <DeleteAccount
        onDeleted={() => {
          // That account is gone, so this phone's data no longer belongs to it.
          if (!otherAccount) {
            releaseFromAccount(getDb());
          }
          showToast({ message: 'Account deleted. Your data is still on this phone.' });
        }}
      />
    </>
  );
}
