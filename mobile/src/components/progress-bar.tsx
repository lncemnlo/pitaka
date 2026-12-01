import { StyleSheet, View } from 'react-native';

import type { BudgetLevel } from '@/features/budgets/budget-repo';
import { useTheme } from '@/theme/theme-context';

type Props = {
  /** 0–1; values above 1 fill the bar. */
  value: number;
  level: BudgetLevel;
  accessibilityLabel: string;
};

/** 6 dp track; fill is accent → warning at 80% → danger at 100% (DESIGN.md §6). */
export function ProgressBar({ value, level, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const fill =
    level === 'over' ? colors.danger : level === 'warning' ? colors.warning : colors.accent;
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.track, { backgroundColor: colors.border }]}
    >
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: fill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
