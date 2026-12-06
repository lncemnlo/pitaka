import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { MoneyText } from '@/components/money-text';
import { formatPeso } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

import { billStatusLabel, StatusChip } from './bill-row';
import type { BillNeedingAttention } from './upcoming';

/** The most a Home card lists; the rest are one tap away on the Bills screen. */
export const BILLS_DUE_LIMIT = 3;

/**
 * Home card for bills that need attention this month. Renders nothing when no bill does,
 * so Home stays quiet most of the month.
 */
export function BillsDueCard({
  items,
  hidden,
}: {
  items: BillNeedingAttention[];
  hidden: boolean;
}) {
  const { colors } = useTheme();
  if (items.length === 0) {
    return null;
  }
  const shown = items.slice(0, BILLS_DUE_LIMIT);
  const more = items.length - shown.length;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <AppText variant="heading" accessibilityRole="header">
        Bills due
      </AppText>
      {shown.map(({ bill, status, days }) => (
        <Pressable
          key={bill.id}
          accessibilityRole="button"
          accessibilityLabel={[
            bill.name,
            hidden ? null : formatPeso(bill.amountCentavos),
            billStatusLabel(status, days),
          ]
            .filter(Boolean)
            .join(', ')}
          accessibilityHint="Opens your bills"
          onPress={() => router.push('/bills')}
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: colors.surfaceRaised },
          ]}
        >
          <View style={styles.text}>
            <AppText variant="bodyStrong">{bill.name}</AppText>
            <StatusChip status={status} days={days} />
          </View>
          <MoneyText centavos={bill.amountCentavos} hidden={hidden} />
        </Pressable>
      ))}
      {more > 0 ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/bills')}
          style={styles.more}
        >
          <AppText tone="accent">
            {more} more {more === 1 ? 'bill' : 'bills'} due
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.md, gap: spacing.sm },
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  text: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
  more: { minHeight: minTouchTarget, justifyContent: 'center' },
});
