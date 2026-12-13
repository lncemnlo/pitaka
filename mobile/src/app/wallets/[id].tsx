import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { RuleError } from '@/lib/errors';
import { WalletForm } from '@/features/wallets/wallet-form';
import type { WalletIcon } from '@/features/wallets/wallet-options';
import { BRAND_COLOR } from '@/features/wallets/wallet-presets';
import {
  countWalletTransactions,
  deleteWallet,
  getWallet,
  setWalletArchived,
  updateWallet,
} from '@/features/wallets/wallet-repo';
import { spacing, type WalletCardColor } from '@/theme/tokens';
import { goBackOr } from '@/lib/navigation';

export default function EditWalletScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const wallet = useDbQuery((d) => getWallet(d, id), ['wallets'], id);
  const txCount = useDbQuery((d) => countWalletTransactions(d, id), ['transactions'], id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState('');

  if (!wallet) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Wallet not found"
          body="It may have been deleted."
        />
      </Screen>
    );
  }

  function run(action: () => void) {
    setActionError('');
    try {
      action();
    } catch (e) {
      if (e instanceof RuleError) {
        setActionError(e.message);
      } else {
        throw e;
      }
    }
  }

  return (
    <Screen>
      <WalletForm
        key={wallet.id}
        submitLabel="Save changes"
        initial={{
          name: wallet.name,
          type: wallet.type,
          color: wallet.color as WalletCardColor | typeof BRAND_COLOR,
          icon: wallet.icon as WalletIcon,
          openingBalanceCentavos: wallet.openingBalanceCentavos,
          creditLimitCentavos: wallet.creditLimitCentavos,
          presetId: wallet.presetId,
          cardNetwork: wallet.cardNetwork,
          last4: wallet.last4,
        }}
        onSubmit={(input) => {
          updateWallet(getDb(), wallet.id, input);
          goBackOr('/wallets');
        }}
      />

      <View style={styles.actions}>
        {actionError ? (
          <AppText tone="danger" accessibilityLiveRegion="polite">
            {actionError}
          </AppText>
        ) : null}
        <Button
          label={wallet.archived ? 'Restore wallet' : 'Archive wallet'}
          icon={wallet.archived ? 'arrow-undo-outline' : 'archive-outline'}
          onPress={() => run(() => setWalletArchived(getDb(), wallet.id, !wallet.archived))}
        />
        <AppText variant="caption" tone="textSecondary">
          {wallet.archived
            ? 'Archived wallets are hidden from Home and not counted in your total.'
            : 'Archiving hides the wallet but keeps its history.'}
        </AppText>
        {txCount === 0 ? (
          <Button
            label="Delete wallet"
            icon="trash-outline"
            variant="destructive"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        title={`Delete ${wallet.name}?`}
        body="This wallet has no transactions. Deleting it removes it from the app."
        confirmLabel="Delete wallet"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          run(() => {
            deleteWallet(getDb(), wallet.id);
            goBackOr('/wallets');
          });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.lg },
});
