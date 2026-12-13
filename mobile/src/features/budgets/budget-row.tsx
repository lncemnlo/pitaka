import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ProgressBar } from '@/components/progress-bar';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

import type { BudgetLevel, BudgetProgress } from './budget-repo';

/** "₱811.00 left" or "Over by ₱20.00": colour is never the only signal (DESIGN.md rule 3). */
export function budgetStatusText(leftCentavos: number): string {
  return leftCentavos >= 0
    ? `${formatPeso(leftCentavos)} left`
    : `Over by ${formatPeso(-leftCentavos)}`;
}

export function levelTone(level: BudgetLevel) {
  return level === 'over' ? 'danger' : level === 'warning' ? 'warning' : 'textSecondary';
}

export function BudgetRow({
  item,
  hidden,
  onPress,
}: {
  item: BudgetProgress;
  hidden: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const status = hidden ? HIDDEN_AMOUNT : budgetStatusText(item.leftCentavos);
  const detail = hidden
    ? ''
    : `${formatPeso(item.spentCentavos)} of ${formatPeso(item.budgetCentavos)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        hidden ? `${item.name} budget` : `${item.name}: ${status}. ${detail} spent`
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
      ]}
    >
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: colors.surfaceRaised }]}>
          <Ionicons
            name={item.icon as ComponentProps<typeof Ionicons>['name']}
            size={18}
            color={colors.textSecondary}
          />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{item.name}</AppText>
          {detail ? (
            <AppText variant="caption" tone="textSecondary" numeric>
              {detail}
            </AppText>
          ) : null}
        </View>
        <AppText variant="bodyStrong" tone={levelTone(item.level)} numeric>
          {status}
        </AppText>
      </View>
      <ProgressBar
        value={item.spentCentavos / item.budgetCentavos}
        level={item.level}
        accessibilityLabel={`${item.name} budget used`}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { padding: spacing.md, borderRadius: radius.md, gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
});
