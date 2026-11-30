import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { MoneyText } from '@/components/money-text';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { WALLET_TYPE_LABELS, walletColorHex } from '@/features/wallets/wallet-options';
import { listWalletBalances, type WalletWithBalance } from '@/features/wallets/wallet-repo';
import { spacing } from '@/theme/tokens';

function WalletRow({ wallet, hidden }: { wallet: WalletWithBalance; hidden: boolean }) {
  return (
    <ListRow
      title={wallet.name}
      subtitle={WALLET_TYPE_LABELS[wallet.type]}
      icon={wallet.icon as never}
      iconBackground={walletColorHex(wallet.color)}
      muted={wallet.archived}
      right={<MoneyText centavos={wallet.balanceCentavos} hidden={hidden} />}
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
