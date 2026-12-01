import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { addMonths, monthLabel, type MonthRef } from '@/lib/dates';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget } from '@/theme/tokens';

type Props = {
  month: MonthRef;
  onChange: (month: MonthRef) => void;
  /** The latest month offered; "next" is hidden once it's reached. */
  latest: MonthRef;
};

/** ‹ November 2026 › — used by Activity, Budgets and Summary. */
export function MonthSwitcher({ month, onChange, latest }: Props) {
  const { colors } = useTheme();
  const atLatest = month.year === latest.year && month.month === latest.month;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        onPress={() => onChange(addMonths(month, -1))}
        style={styles.iconButton}
      >
        <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
      </Pressable>
      <AppText variant="heading" accessibilityLiveRegion="polite">
        {monthLabel(month)}
      </AppText>
      {atLatest ? (
        <View style={styles.iconButton} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => onChange(addMonths(month, 1))}
          style={styles.iconButton}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
