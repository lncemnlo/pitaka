import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { MoneyText } from '@/components/money-text';
import { PickerSheet, type PickerOption } from '@/components/picker-sheet';
import { Screen } from '@/components/screen';
import { useDbQuery } from '@/db/use-db-query';
import { listCategories } from '@/features/categories/category-repo';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { groupByDay } from '@/features/transactions/group-by-day';
import { listTransactions, totalsForRange } from '@/features/transactions/transaction-repo';
import { TransactionRow } from '@/features/transactions/transaction-row';
import { walletColorHex } from '@/features/wallets/wallet-options';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { addMonths, monthLabel, monthOf, monthRange, type MonthRef } from '@/lib/dates';
import { formatPeso, HIDDEN_AMOUNT } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Filter: ${label}`}
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          backgroundColor: active ? colors.accentSoft : colors.surface,
          borderColor: active ? colors.accent : colors.border,
        },
      ]}
    >
      <AppText
        variant="bodyStrong"
        tone={active ? 'textPrimary' : 'textSecondary'}
        numberOfLines={1}
      >
        {label}
      </AppText>
      <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

export default function TransactionsScreen() {
  const { colors } = useTheme();
  const [hidden] = useHideAmounts();
  // The current month is captured once, keeping render pure.
  const [currentMonth] = useState<MonthRef>(() => monthOf(Date.now()));
  const [month, setMonth] = useState<MonthRef>(currentMonth);
  const [search, setSearch] = useState('');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [picker, setPicker] = useState<'wallet' | 'category' | null>(null);
  // Which list the sheet shows; kept after closing so it doesn't change while sliding away.
  const [sheetKind, setSheetKind] = useState<'wallet' | 'category'>('wallet');
  const openPicker = (kind: 'wallet' | 'category') => {
    setSheetKind(kind);
    setPicker(kind);
  };

  const { from, to } = monthRange(month);
  const filterKey = [from, search, walletId, categoryId].join('|');
  const items = useDbQuery(
    (d) =>
      listTransactions(d, {
        from,
        to,
        search,
        walletId: walletId ?? undefined,
        categoryId: categoryId ?? undefined,
      }),
    ['transactions', 'wallets', 'categories'],
    filterKey,
  );
  const totals = useDbQuery((d) => totalsForRange(d, from, to), ['transactions'], String(from));
  const wallets = useDbQuery(listWalletBalances, ['wallets']);
  const categories = useDbQuery(
    (d) => [
      ...listCategories(d, 'expense', { includeArchived: true }),
      ...listCategories(d, 'income', { includeArchived: true }),
    ],
    ['categories'],
  );
  const groups = useMemo(() => groupByDay(items), [items]);
  const filtered = Boolean(search.trim() || walletId || categoryId);
  const isCurrentMonth = from === monthRange(currentMonth).from;

  const walletOptions: PickerOption[] = [
    { value: '', label: 'All wallets' },
    ...wallets.map((w) => ({
      value: w.id,
      label: w.name,
      subtitle: w.archived ? 'Archived' : undefined,
      icon: w.icon as PickerOption['icon'],
      iconBackground: walletColorHex(w.color),
    })),
  ];
  const categoryOptions: PickerOption[] = [
    { value: '', label: 'All categories' },
    ...categories.map((c) => ({
      value: c.id,
      label: c.name,
      subtitle: `${c.kind === 'expense' ? 'Expense' : 'Income'}${c.archived ? ' · hidden' : ''}`,
      icon: c.icon as PickerOption['icon'],
    })),
  ];
  const walletLabel = wallets.find((w) => w.id === walletId)?.name ?? 'All wallets';
  const categoryLabel = categories.find((c) => c.id === categoryId)?.name ?? 'All categories';

  return (
    <Screen title="Transactions">
      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => setMonth((m) => addMonths(m, -1))}
          style={styles.iconButton}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
        </Pressable>
        <AppText variant="heading" accessibilityLiveRegion="polite">
          {monthLabel(month)}
        </AppText>
        {isCurrentMonth ? (
          <View style={styles.iconButton} />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => setMonth((m) => addMonths(m, 1))}
            style={styles.iconButton}
          >
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      <View style={styles.totals}>
        <View style={[styles.tile, { backgroundColor: colors.surface }]}>
          <AppText variant="caption" tone="textSecondary">
            Spent
          </AppText>
          <MoneyText centavos={totals.expenseCentavos} hidden={hidden} variant="heading" />
        </View>
        <View style={[styles.tile, { backgroundColor: colors.surface }]}>
          <AppText variant="caption" tone="textSecondary">
            Income
          </AppText>
          <MoneyText
            centavos={totals.incomeCentavos}
            hidden={hidden}
            variant="heading"
            color={colors.accent}
          />
        </View>
      </View>

      <View style={[styles.search, { backgroundColor: colors.surface }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          accessibilityLabel="Search transactions"
          value={search}
          onChangeText={setSearch}
          placeholder="Search notes, categories, wallets"
          placeholderTextColor={colors.textMuted}
          style={[typography.body, styles.searchInput, { color: colors.textPrimary }]}
        />
        {search ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => setSearch('')}
            hitSlop={12}
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filters}>
        <FilterChip
          label={walletLabel}
          active={Boolean(walletId)}
          onPress={() => openPicker('wallet')}
        />
        <FilterChip
          label={categoryLabel}
          active={Boolean(categoryId)}
          onPress={() => openPicker('category')}
        />
      </View>

      {groups.length === 0 ? (
        <EmptyState
          icon={filtered ? 'search-outline' : 'receipt-outline'}
          title={filtered ? 'No matches' : `Nothing logged in ${monthLabel(month).split(' ')[0]}`}
          body={
            filtered
              ? 'Try another search or clear the filters.'
              : 'Tap + to log an expense, income or transfer.'
          }
        />
      ) : (
        groups.map((group) => (
          <View key={group.key} style={styles.group}>
            <View style={styles.groupHeader}>
              <AppText variant="caption" tone="textSecondary" accessibilityRole="header">
                {group.label}
              </AppText>
              <AppText variant="caption" tone="textSecondary" numeric>
                {hidden
                  ? HIDDEN_AMOUNT
                  : group.netCentavos === 0
                    ? ''
                    : formatPeso(group.netCentavos, { sign: 'always' })}
              </AppText>
            </View>
            {group.items.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                hidden={hidden}
                onPress={() => router.push({ pathname: '/add', params: { id: tx.id } })}
              />
            ))}
          </View>
        ))
      )}

      <PickerSheet
        visible={picker !== null}
        title={sheetKind === 'wallet' ? 'Show wallet' : 'Show category'}
        options={sheetKind === 'wallet' ? walletOptions : categoryOptions}
        selected={(sheetKind === 'wallet' ? walletId : categoryId) ?? ''}
        onSelect={(value) =>
          sheetKind === 'wallet' ? setWalletId(value || null) : setCategoryId(value || null)
        }
        onClose={() => setPicker(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totals: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1, padding: spacing.md, borderRadius: radius.md, gap: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  searchInput: { flex: 1, paddingVertical: spacing.sm },
  filters: { flexDirection: 'row', gap: spacing.sm },
  filterChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  group: { gap: 2 },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    marginTop: spacing.sm,
  },
});
