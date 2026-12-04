import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { MoneyText } from '@/components/money-text';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { WALLET_TYPE_LABELS } from '@/features/wallets/wallet-options';
import { resolveWalletLook } from '@/features/wallets/wallet-presets';
import {
  availableCreditCentavos,
  listWalletBalances,
  type WalletWithBalance,
} from '@/features/wallets/wallet-repo';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { spacing } from '@/theme/tokens';

function WalletRow({ wallet, hidden }: { wallet: WalletWithBalance; hidden: boolean }) {
  const isCredit = wallet.type === 'credit';
  const available = availableCreditCentavos(wallet);
  return (
    <ListRow
      title={wallet.name}
      subtitle={
        isCredit && available !== null && !hidden
          ? `${WALLET_TYPE_LABELS[wallet.type]} · Available ${formatPeso(available)}`
          : WALLET_TYPE_LABELS[wallet.type]
      }
      icon={wallet.icon as never}
      iconBackground={resolveWalletLook(wallet.color, wallet.presetId).solid}
      muted={wallet.archived}
      right={
        isCredit ? (
          <AppText variant="bodyStrong">
            {hidden ? HIDDEN_AMOUNT : `Owed ${formatPeso(Math.max(0, -wallet.balanceCentavos))}`}
          </AppText>
        ) : (
          <MoneyText centavos={wallet.balanceCentavos} hidden={hidden} />
        )
      }
      onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: wallet.id } })}
    />
  );
}

export default function WalletsScreen() {
  const wallets = useDbQuery(listWalletBalances, ['wallets', 'transactions']);
  const [hidden] = useHideAmounts();
  const active = wallets.filter((w) => !w.archived);
  const archived = wallets.filter((w) => w.archived);

  return (
    <Screen>
      <View style={styles.list}>
        {active.map((w) => (
          <WalletRow key={w.id} wallet={w} hidden={hidden} />
        ))}
      </View>
      <Button label="Add wallet" icon="add" onPress={() => router.push('/wallets/new')} />

      {archived.length > 0 ? (
        <View style={styles.list}>
          <AppText variant="caption" tone="textSecondary" style={styles.section}>
            Archived · not counted in your total
          </AppText>
          {archived.map((w) => (
            <WalletRow key={w.id} wallet={w} hidden={hidden} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  section: { marginTop: spacing.md },
});
