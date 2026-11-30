import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

import type { TransactionListItem } from './transaction-repo';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function describeTransaction(tx: TransactionListItem): { title: string; subtitle: string } {
  if (tx.type === 'transfer') {
    return {
      title: tx.note ?? 'Transfer',
      subtitle: `${tx.walletName} → ${tx.toWalletName ?? 'wallet'}`,
    };
  }
  return {
    title: tx.note ?? tx.categoryName ?? 'Transaction',
    subtitle: tx.note ? `${tx.categoryName} · ${tx.walletName}` : tx.walletName,
  };
}

/** One transaction in a list (DESIGN.md §6, TransactionRow). Expenses are not red (§2). */
export function TransactionRow({
  tx,
  hidden,
  onPress,
}: {
  tx: TransactionListItem;
  hidden: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { title, subtitle } = describeTransaction(tx);
  const icon: IconName =
    tx.type === 'transfer'
      ? 'swap-horizontal'
      : ((tx.categoryIcon ?? 'pricetag-outline') as IconName);

  const amount = hidden
    ? HIDDEN_AMOUNT
    : tx.type === 'expense'
      ? formatPeso(-tx.amountCentavos)
      : tx.type === 'income'
        ? formatPeso(tx.amountCentavos, { sign: 'always' })
        : formatPeso(tx.amountCentavos);
  const amountColor =
    tx.type === 'income'
      ? colors.accent
      : tx.type === 'transfer'
        ? colors.textSecondary
        : colors.textPrimary;
  const kind = tx.type === 'expense' ? 'Expense' : tx.type === 'income' ? 'Income' : 'Transfer';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${kind}, ${title}, ${subtitle}, ${hidden ? 'amount hidden' : amount}`}
      accessibilityHint="Opens this transaction to edit it"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
    >
      <View style={[styles.icon, { backgroundColor: colors.surfaceRaised }]}>
        <Ionicons name={icon} size={18} color={colors.textSecondary} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      <AppText
        numeric
        style={[typography.bodyStrong, { color: amountColor }]}
        accessibilityElementsHidden
      >
        {amount}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
