import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { MonthSwitcher } from '@/components/month-switcher';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { CategoryBreakdown, DailyChart, IncomeExpenseChart } from '@/features/summary/charts';
import { dailySpending, spendingByCategory } from '@/features/summary/summary-repo';
import { totalsForRange } from '@/features/transactions/transaction-repo';
import { monthLabel, monthOf, monthRange, type MonthRef } from '@/lib/dates';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

function Card({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

/** Opening month from the route, e.g. /summary?year=2026&month=10, else this month. */
function initialMonth(year?: string, month?: string): MonthRef {
  const y = Number(year);
  const m = Number(month);
  if (Number.isInteger(y) && Number.isInteger(m) && m >= 0 && m <= 11) {
    return { year: y, month: m };
  }
  return monthOf(Date.now());
}

export default function SummaryScreen() {
  const params = useLocalSearchParams<{ year?: string; month?: string }>();
  const [hidden] = useHideAmounts();
  const [currentMonth] = useState<MonthRef>(() => monthOf(Date.now()));
  const [month, setMonth] = useState<MonthRef>(() => initialMonth(params.year, params.month));
  const key = `${month.year}-${month.month}`;
  const { from, to } = monthRange(month);

  const totals = useDbQuery((d) => totalsForRange(d, from, to), ['transactions'], key);
  const days = useDbQuery((d) => dailySpending(d, month), ['transactions'], key);
  const byCategory = useDbQuery(
    (d) => spendingByCategory(d, month),
    ['transactions', 'categories'],
    key,
  );
  const net = totals.incomeCentavos - totals.expenseCentavos;
  const empty = totals.incomeCentavos === 0 && totals.expenseCentavos === 0;
  const monthShort = monthLabel(month).slice(0, 3);

  return (
    <Screen>
      <MonthSwitcher month={month} onChange={setMonth} latest={currentMonth} />

      {empty ? (
        <EmptyState
          icon="bar-chart-outline"
          title={`Nothing logged in ${monthLabel(month).split(' ')[0]}`}
          body="Your spending by category and by day will show here."
        />
      ) : (
        <>
          <Card title="Income vs spending">
            <IncomeExpenseChart
              incomeCentavos={totals.incomeCentavos}
              expenseCentavos={totals.expenseCentavos}
              hidden={hidden}
            />
            <AppText tone={net >= 0 ? 'accent' : 'textSecondary'} numeric>
              {hidden
                ? HIDDEN_AMOUNT
                : net >= 0
                  ? `You kept ${formatPeso(net)}`
                  : `You spent ${formatPeso(-net)} more than you earned`}
            </AppText>
          </Card>

          <Card title="Spending by day">
            <DailyChart days={days} hidden={hidden} monthShort={monthShort} />
          </Card>

          <Card title="Spending by category">
            {byCategory.length ? (
              <CategoryBreakdown items={byCategory} hidden={hidden} />
            ) : (
              <AppText tone="textSecondary">No spending this month.</AppText>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
});
