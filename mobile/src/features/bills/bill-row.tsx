import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MoneyText } from '@/components/money-text';
import type { Bill } from '@/db/schema';
import type { MonthRef } from '@/lib/dates';
import { formatPeso } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

import { billStatus, daysUntilDue, dueDateFor, type BillStatus } from './due-dates';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Tone = 'accent' | 'warning' | 'danger' | 'textSecondary';

const SHORT_MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

/** "Paid", "Due in 3 days", "Due today", "Overdue" or "Upcoming". `days` is from daysUntilDue. */
export function billStatusLabel(status: BillStatus, days: number): string {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'due_today':
      return 'Due today';
    case 'overdue':
      return 'Overdue';
    case 'due_soon':
      return `Due in ${days} ${days === 1 ? 'day' : 'days'}`;
    default:
      return 'Upcoming';
  }
}

/** Every status has an icon as well as words: colour is never the only signal. */
const STATUS_LOOK: Record<BillStatus, { icon: IconName; tone: Tone }> = {
  paid: { icon: 'checkmark-circle-outline', tone: 'accent' },
  upcoming: { icon: 'time-outline', tone: 'textSecondary' },
  due_soon: { icon: 'time-outline', tone: 'warning' },
  due_today: { icon: 'alert-circle-outline', tone: 'warning' },
  overdue: { icon: 'warning-outline', tone: 'danger' },
};

/** "Due Dec 15" for the month being viewed (short months use their last day). */
export function dueText(dueDay: number, month: MonthRef): string {
  const due = new Date(dueDateFor(dueDay, month));
  return `Due ${SHORT_MONTHS[due.getMonth()]} ${due.getDate()}`;
}

export function StatusChip({ status, days }: { status: BillStatus; days: number }) {
  const { colors } = useTheme();
  const look = STATUS_LOOK[status];
  return (
    <View style={[styles.chip, { backgroundColor: colors.surfaceRaised }]}>
      <Ionicons name={look.icon} size={16} color={colors[look.tone]} accessible={false} />
      <AppText variant="small" tone={look.tone}>
        {billStatusLabel(status, days)}
      </AppText>
    </View>
  );
}

export function BillRow({
  bill,
  month,
  paid,
  now,
  hidden,
  onPress,
  onMarkPaid,
}: {
  bill: Bill;
  month: MonthRef;
  /** `isPaidFor(bill, month)`; the caller computes it so this file stays free of the database. */
  paid: boolean;
  /** Passed in (not read here) so tests are deterministic. */
  now: number;
  hidden: boolean;
  onPress: () => void;
  /** Shows a "Mark as paid" button for unpaid active bills. */
  onMarkPaid?: () => void;
}) {
  const { colors } = useTheme();
  const status = billStatus({
    dueDay: bill.dueDay,
    noticeDays: bill.remindDaysBefore,
    month,
    paid,
    now,
  });
  const days = daysUntilDue(bill.dueDay, month, now);
  const due = dueText(bill.dueDay, month);
  const statusText = billStatusLabel(status, days);
  const label = [
    bill.name,
    hidden ? null : formatPeso(bill.amountCentavos),
    due.toLowerCase(),
    bill.active ? statusText : 'turned off',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [styles.top, pressed && { backgroundColor: colors.surfaceRaised }]}
      >
        <View style={styles.text}>
          <AppText variant="bodyStrong">{bill.name}</AppText>
          <AppText variant="caption" tone="textSecondary">
            {due}
          </AppText>
        </View>
        <MoneyText centavos={bill.amountCentavos} hidden={hidden} />
      </Pressable>
      {bill.active ? (
        <View style={styles.footer}>
          <StatusChip status={status} days={days} />
          {!paid && onMarkPaid ? (
            <Button
              label="Mark as paid"
              icon="checkmark"
              onPress={onMarkPaid}
              accessibilityHint={`Records ${bill.name} as paid`}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: spacing.sm, gap: spacing.sm },
  top: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  text: { flex: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
});
