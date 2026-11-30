import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { BalanceHeader } from '@/features/wallets/balance-header';
import { WalletCarousel } from '@/features/wallets/wallet-carousel';
import { listWalletBalances, totalBalance } from '@/features/wallets/wallet-repo';
import { spacing } from '@/theme/tokens';

export default function HomeScreen() {
  const wallets = useDbQuery(listWalletBalances, ['wallets', 'transactions']);
  const [hidden, toggleHidden] = useHideAmounts();
  const active = wallets.filter((w) => !w.archived);

  return (
    <Screen>
      <BalanceHeader
        totalCentavos={totalBalance(wallets)}
        hidden={hidden}
        onToggleHidden={toggleHidden}
      />

      <View style={styles.sectionHeader}>
        <AppText variant="heading" accessibilityRole="header">
          Your wallets
        </AppText>
        <Pressable accessibilityRole="link" onPress={() => router.push('/wallets')} hitSlop={12}>
          <AppText tone="accent">See all</AppText>
        </Pressable>
      </View>
      <WalletCarousel wallets={active} hidden={hidden} />

      <EmptyState
        icon="list-outline"
        title="Spending shows up here next"
        body="Logging expenses, income and transfers arrives in milestone M2."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
});
