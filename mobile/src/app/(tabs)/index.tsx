import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { listTransactions } from '@/features/transactions/transaction-repo';
import { TransactionRow } from '@/features/transactions/transaction-row';
import { BalanceHeader } from '@/features/wallets/balance-header';
import { WalletCarousel } from '@/features/wallets/wallet-carousel';
import { listWalletBalances, totalBalance } from '@/features/wallets/wallet-repo';
import { spacing } from '@/theme/tokens';

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`See all ${title.toLowerCase()}`}
        onPress={onSeeAll}
        hitSlop={12}
      >
        <AppText tone="accent">See all</AppText>
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const wallets = useDbQuery(listWalletBalances, ['wallets', 'transactions']);
  const recent = useDbQuery(
    (d) => listTransactions(d, { limit: 5 }),
    ['transactions', 'wallets', 'categories'],
  );
  const [hidden, toggleHidden] = useHideAmounts();
  const active = wallets.filter((w) => !w.archived);

  return (
    <Screen>
      <BalanceHeader
        totalCentavos={totalBalance(wallets)}
        hidden={hidden}
        onToggleHidden={toggleHidden}
      />

      <SectionHeader title="Your wallets" onSeeAll={() => router.push('/wallets')} />
      <WalletCarousel wallets={active} hidden={hidden} />

      <SectionHeader title="Recent" onSeeAll={() => router.push('/transactions')} />
      {recent.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon="receipt-outline"
            title="Log your first expense"
            body="It takes a few seconds: amount, category, save."
          />
          <Button
            label="Add expense"
            variant="primary"
            icon="add"
            onPress={() => router.push('/add')}
          />
        </View>
      ) : (
        <View>
          {recent.map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              hidden={hidden}
              onPress={() => router.push({ pathname: '/add', params: { id: tx.id } })}
            />
          ))}
        </View>
      )}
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
  empty: { gap: spacing.md },
});
