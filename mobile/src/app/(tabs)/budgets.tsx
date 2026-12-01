import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import type Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { MoneyText } from '@/components/money-text';
import { MonthSwitcher } from '@/components/month-switcher';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { budgetLevel, listBudgetProgress, sumBudgets } from '@/features/budgets/budget-repo';
import { BudgetRow, levelTone } from '@/features/budgets/budget-row';
import { listCategories } from '@/features/categories/category-repo';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { monthOf, type MonthRef } from '@/lib/dates';
import { formatPeso } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function BudgetsScreen() {
  const { colors } = useTheme();
  const [hidden] = useHideAmounts();
  const [currentMonth] = useState<MonthRef>(() => monthOf(Date.now()));
  const [month, setMonth] = useState<MonthRef>(currentMonth);
  const monthKey = `${month.year}-${month.month}`;

  const progress = useDbQuery(
    (d) => listBudgetProgress(d, month),
    ['budgets', 'transactions', 'categories'],
    monthKey,
  );
  const expenseCategories = useDbQuery((d) => listCategories(d, 'expense'), ['categories']);
  const unbudgeted = expenseCategories.filter((c) => !progress.some((p) => p.categoryId === c.id));
  const total = sumBudgets(progress);
  const totalLevel = progress.length
    ? budgetLevel(total.spentCentavos, total.budgetCentavos)
    : 'ok';
  const openBudget = (categoryId: string) =>
    router.push({ pathname: '/budget/[categoryId]', params: { categoryId } });

  return (
    <Screen title="Budgets">
      <MonthSwitcher month={month} onChange={setMonth} latest={currentMonth} />

      {progress.length === 0 ? (
        <EmptyState
          icon="pie-chart-outline"
          title="No budgets yet"
          body="Set a monthly limit for a category, like ₱5,000 for Food. It repeats every month."
        />
      ) : (
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <AppText variant="caption" tone="textSecondary">
            {total.leftCentavos >= 0 ? 'Left to spend' : 'Over budget by'}
          </AppText>
          <MoneyText
            centavos={Math.abs(total.leftCentavos)}
            hidden={hidden}
            variant="display"
            color={total.leftCentavos < 0 ? colors.danger : undefined}
          />
          <ProgressBar
            value={total.spentCentavos / total.budgetCentavos}
            level={totalLevel}
            accessibilityLabel="All budgets used"
          />
          {hidden ? null : (
            <AppText variant="caption" tone={levelTone(totalLevel)} numeric>
              {formatPeso(total.spentCentavos)} spent of {formatPeso(total.budgetCentavos)}
            </AppText>
          )}
        </View>
      )}

      <View style={styles.list}>
        {progress.map((item) => (
          <BudgetRow
            key={item.categoryId}
            item={item}
            hidden={hidden}
            onPress={() => openBudget(item.categoryId)}
          />
        ))}
      </View>

      {unbudgeted.length > 0 ? (
        <View style={styles.list}>
          <AppText variant="heading" accessibilityRole="header" style={styles.section}>
            {progress.length ? 'Add a budget' : 'Choose a category'}
          </AppText>
          {unbudgeted.map((c) => (
            <ListRow
              key={c.id}
              title={c.name}
              subtitle="No budget"
              icon={c.icon as IconName}
              onPress={() => openBudget(c.id)}
            />
          ))}
        </View>
      ) : null}

      <Button
        label="Monthly summary"
        icon="bar-chart-outline"
        onPress={() =>
          router.push({
            pathname: '/summary',
            params: { year: String(month.year), month: String(month.month) },
          })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.sm },
  list: { gap: spacing.sm },
  section: { marginTop: spacing.sm },
});
