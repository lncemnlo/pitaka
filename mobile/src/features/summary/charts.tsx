/**
 * Small charts drawn with plain Views (no chart library): enough for bars, works the same
 * on Android and web, and needs no native module. Each chart has a text summary for screen
 * readers, because the bars alone say nothing to them.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

import type { CategorySpending } from './summary-repo';

const pct = (value: number, max: number) => `${max > 0 ? Math.round((value / max) * 100) : 0}%`;

/** Two bars: income and spending, scaled to the larger one. */
export function IncomeExpenseChart({
  incomeCentavos,
  expenseCentavos,
  hidden,
}: {
  incomeCentavos: number;
  expenseCentavos: number;
  hidden: boolean;
}) {
  const { colors } = useTheme();
  const max = Math.max(incomeCentavos, expenseCentavos);
  const rows = [
    { label: 'Income', value: incomeCentavos, color: colors.accent },
    { label: 'Spent', value: expenseCentavos, color: colors.textSecondary },
  ];
  return (
    <View style={styles.stack}>
      {rows.map((row) => (
        <View
          key={row.label}
          style={styles.hRow}
          accessible
          accessibilityLabel={`${row.label}: ${hidden ? 'hidden' : formatPeso(row.value)}`}
        >
          <AppText variant="caption" tone="textSecondary" style={styles.hLabel}>
            {row.label}
          </AppText>
          <View style={[styles.hTrack, { backgroundColor: colors.border }]}>
            <View
              style={[styles.hBar, { width: pct(row.value, max), backgroundColor: row.color }]}
            />
          </View>
          <AppText variant="caption" numeric style={styles.hValue}>
            {hidden ? HIDDEN_AMOUNT : formatPeso(row.value)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const CHART_HEIGHT = 120;

/** One bar per day of the month; the highest day is highlighted. */
export function DailyChart({
  days,
  hidden,
  monthShort,
}: {
  days: readonly number[];
  hidden: boolean;
  monthShort: string;
}) {
  const { colors } = useTheme();
  const max = Math.max(...days, 0);
  const total = days.reduce((a, b) => a + b, 0);
  const peakDay = days.indexOf(max) + 1;
  const summary =
    max === 0
      ? 'No spending this month'
      : hidden
        ? `Spending per day. Highest on ${peakDay} ${monthShort}`
        : `Spending per day. Highest on ${peakDay} ${monthShort}: ${formatPeso(max)}. Total ${formatPeso(total)}`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} style={styles.stack}>
      <View style={styles.bars}>
        {days.map((value, i) => (
          <View key={i} style={styles.barSlot}>
            <View
              style={[
                styles.vBar,
                {
                  height: value > 0 ? Math.max(2, (value / max) * CHART_HEIGHT) : 0,
                  backgroundColor: value === max && max > 0 ? colors.accent : colors.textMuted,
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        <AppText variant="caption" tone="textSecondary">
          1
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          15
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {days.length}
        </AppText>
      </View>
      {max > 0 && !hidden ? (
        <AppText variant="caption" tone="textSecondary" numeric>
          Highest: {formatPeso(max)} on {peakDay} {monthShort}
        </AppText>
      ) : null}
    </View>
  );
}

/** Spending per category with its share of the month. */
export function CategoryBreakdown({
  items,
  hidden,
}: {
  items: readonly CategorySpending[];
  hidden: boolean;
}) {
  const { colors } = useTheme();
  const total = items.reduce((sum, c) => sum + c.totalCentavos, 0);
  const max = items[0]?.totalCentavos ?? 0;
  return (
    <View style={styles.stack}>
      {items.map((c) => {
        const share = total > 0 ? Math.round((c.totalCentavos / total) * 100) : 0;
        const amount = hidden ? HIDDEN_AMOUNT : formatPeso(c.totalCentavos);
        return (
          <View
            key={c.categoryId}
            accessible
            accessibilityLabel={`${c.name}: ${hidden ? 'amount hidden' : amount}, ${share}% of spending`}
            style={styles.catRow}
          >
            <View style={[styles.icon, { backgroundColor: colors.surfaceRaised }]}>
              <Ionicons
                name={c.icon as ComponentProps<typeof Ionicons>['name']}
                size={16}
                color={colors.textSecondary}
              />
            </View>
            <View style={styles.catBody}>
              <View style={styles.catTop}>
                <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                  {c.name}
                </AppText>
                <AppText variant="caption" tone="textSecondary" numeric>
                  {share}%
                </AppText>
                <AppText variant="bodyStrong" numeric>
                  {amount}
                </AppText>
              </View>
              <View style={[styles.track, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.hBar,
                    { width: pct(c.totalCentavos, max), backgroundColor: colors.accent },
                  ]}
                />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  hRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hLabel: { width: 52 },
  hValue: { minWidth: 96, textAlign: 'right' },
  // A bar track: fixed height. hTrack also stretches across a row.
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  hTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  hBar: { height: '100%', borderRadius: 4 },
  bars: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barSlot: { flex: 1, justifyContent: 'flex-end' },
  vBar: { borderRadius: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  catBody: { flex: 1, gap: 6 },
  catTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
