import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { MoneyText } from '@/components/money-text';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { listBills } from '@/features/bills/bill-repo';
import { BillsDueCard } from '@/features/bills/bills-due-card';
import { billsNeedingAttention } from '@/features/bills/upcoming';
import { budgetLevel, listBudgetProgress, sumBudgets } from '@/features/budgets/budget-repo';
import { budgetStatusText, levelTone } from '@/features/budgets/budget-row';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { listTransactions, totalsForRange } from '@/features/transactions/transaction-repo';
import { monthLabel, monthOf, monthRange, type MonthRef } from '@/lib/dates';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { TransactionRow } from '@/features/transactions/transaction-row';
import { BalanceHeader } from '@/features/wallets/balance-header';
import { WalletCarousel } from '@/features/wallets/wallet-carousel';
import { listWalletBalances, totalBalance } from '@/features/wallets/wallet-repo';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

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
        style={styles.seeAll}
      >
        <AppText tone="accent">See all</AppText>
      </Pressable>
    </View>
  );
}

/** This month's spending against the total budget (SPEC §11 Home). */
function MonthCard({ hidden }: { hidden: boolean }) {
  const { colors } = useTheme();
  const [month] = useState<MonthRef>(() => monthOf(Date.now()));
  const progress = useDbQuery(
    (d) => listBudgetProgress(d, month),
    ['budgets', 'transactions', 'categories'],
  );
  const spent = useDbQuery(
    (d) => {
      const { from, to } = monthRange(month);
      return totalsForRange(d, from, to).expenseCentavos;
    },
    ['transactions'],
  );
  const total = sumBudgets(progress);
  const hasBudget = progress.length > 0;
  const level = hasBudget ? budgetLevel(total.spentCentavos, total.budgetCentavos) : 'ok';
  const label = hidden
    ? 'This month. Amounts hidden'
    : hasBudget
      ? `This month: ${budgetStatusText(total.leftCentavos)} of ${formatPeso(total.budgetCentavos)} budget. Spent ${formatPeso(spent)} in total`
      : `This month: spent ${formatPeso(spent)}. Set a budget`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.navigate('/budgets')}
      style={[styles.monthCard, { backgroundColor: colors.surface }]}
    >
      <View style={styles.monthTop}>
        <View>
          <AppText variant="caption" tone="textSecondary">
            Spent in {monthLabel(month).split(' ')[0]}
          </AppText>
          <MoneyText centavos={spent} hidden={hidden} variant="heading" />
        </View>
        <AppText variant="caption" tone={hasBudget ? levelTone(level) : 'accent'} numeric>
          {hasBudget
            ? hidden
              ? HIDDEN_AMOUNT
              : budgetStatusText(total.leftCentavos)
            : 'Set a budget'}
        </AppText>
      </View>
      {hasBudget ? (
        <ProgressBar
          value={total.spentCentavos / total.budgetCentavos}
          level={level}
          accessibilityLabel="Budget used this month"
        />
      ) : null}
    </Pressable>
  );
}

export default function HomeScreen() {
  const wallets = useDbQuery(listWalletBalances, ['wallets', 'transactions']);
  const recent = useDbQuery(
    (d) => listTransactions(d, { limit: 5 }),
    ['transactions', 'wallets', 'categories'],
  );
  const [hidden, toggleHidden] = useHideAmounts();
  const [now] = useState(() => Date.now());
  const billsDue = useDbQuery((d) => billsNeedingAttention(listBills(d), now), ['bills']);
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

      <MonthCard hidden={hidden} />
      <BillsDueCard items={billsDue} hidden={hidden} />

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
    // The link is 48 dp tall; pull the neighbours in so the gap looks the same as before.
    marginTop: -spacing.xs,
    marginBottom: -spacing.md,
  },
  seeAll: { minHeight: minTouchTarget, minWidth: minTouchTarget, justifyContent: 'center' },
  empty: { gap: spacing.md },
  monthCard: { padding: spacing.md, borderRadius: radius.md, gap: spacing.sm },
  monthTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
});
