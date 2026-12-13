import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PickerSheet, type PickerOption } from '@/components/picker-sheet';
import { SegmentedControl } from '@/components/segmented-control';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import type { CategoryKind } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { checkBudgetAlert } from '@/features/budgets/budget-repo';
import { AmountKeypad } from '@/features/transactions/amount-keypad';
import {
  categoriesByUsage,
  createTransaction,
  defaultWalletId,
  deleteTransaction,
  getTransaction,
  restoreTransaction,
  updateTransaction,
} from '@/features/transactions/transaction-repo';
import { walletColorHex } from '@/features/wallets/wallet-options';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { addDays, dayLabel, startOfDay, timestampForDay } from '@/lib/dates';
import { RuleError, ValidationError } from '@/lib/errors';
import { applyKey, displayInput, inputToCentavos, type KeypadKey } from '@/lib/keypad';
import { centavosToInput } from '@/lib/money';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

type TxType = 'expense' | 'income' | 'transfer';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
] as const;

function SelectChip({
  label,
  value,
  icon,
  onPress,
  error,
}: {
  label: string;
  value: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  error?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value}
      onPress={onPress}
      style={[
        styles.selectChip,
        { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
      ]}
    >
      <Ionicons name={icon} size={16} color={colors.textSecondary} />
      <AppText numberOfLines={1} style={styles.flexText}>
        {value}
      </AppText>
      <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

export default function QuickAddScreen() {
  const { colors } = useTheme();
  const showToast = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();

  // Load the transaction being edited once; the form then owns its state.
  const [existing] = useState(() => (id ? getTransaction(getDb(), id) : undefined));
  const isEdit = Boolean(existing);

  const [type, setType] = useState<TxType>(existing?.type ?? 'expense');
  const [input, setInput] = useState(existing ? centavosToInput(existing.amountCentavos) : '');
  const [walletId, setWalletId] = useState<string | undefined>(
    existing?.walletId ?? defaultWalletId(getDb()),
  );
  const [toWalletId, setToWalletId] = useState<string | null>(existing?.toWalletId ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId ?? null);
  // "Today" is captured once when the screen opens, keeping render pure.
  const [today] = useState(() => startOfDay(Date.now()));
  const [day, setDay] = useState(() => (existing ? startOfDay(existing.occurredAt) : today));
  const [note, setNote] = useState(existing?.note ?? '');
  const [picker, setPicker] = useState<'wallet' | 'toWallet' | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const kind: CategoryKind | null = type === 'transfer' ? null : type;
  const categories = useDbQuery(
    (d) => (kind ? categoriesByUsage(d, kind) : []),
    ['categories', 'transactions'],
    kind ?? '',
  );
  const wallets = useDbQuery(listWalletBalances, ['wallets']);

  const walletOptions: PickerOption[] = useMemo(
    () =>
      wallets
        .filter((w) => !w.archived || w.id === existing?.walletId || w.id === existing?.toWalletId)
        .map((w) => ({
          value: w.id,
          label: w.name,
          icon: w.icon as PickerOption['icon'],
          iconBackground: walletColorHex(w.color),
        })),
    [wallets, existing],
  );
  const walletName = (wid: string | null | undefined) =>
    wallets.find((w) => w.id === wid)?.name ?? 'Choose';

  // Keep the chosen category valid for the selected kind; default to the most used.
  const selectedCategory =
    kind && categories.some((c) => c.id === categoryId) ? categoryId : (categories[0]?.id ?? null);

  const amount = inputToCentavos(input);
  const isToday = day === today;

  function changeType(next: TxType) {
    setType(next);
    setCategoryId(null);
    setErrors({});
  }

  function onKey(key: KeypadKey) {
    setInput((current) => applyKey(current, key));
    setErrors((e) => (e.amountCentavos ? {} : e));
  }

  function save() {
    setErrors({});
    const values = {
      type,
      amountCentavos: amount,
      walletId: walletId ?? '',
      toWalletId: type === 'transfer' ? toWalletId : null,
      categoryId: type === 'transfer' ? null : selectedCategory,
      note,
      occurredAt:
        existing && startOfDay(existing.occurredAt) === day
          ? existing.occurredAt
          : timestampForDay(day),
    };
    try {
      if (existing) {
        updateTransaction(getDb(), existing.id, values);
      } else {
        createTransaction(getDb(), values);
      }
      const alert =
        type === 'expense' ? checkBudgetAlert(getDb(), values.categoryId, values.occurredAt) : null;
      goBackOr('/');
      if (alert) {
        showToast({
          message:
            alert.threshold === 100
              ? `You've reached your ${alert.categoryName} budget`
              : `You've used 80% of your ${alert.categoryName} budget`,
          actionLabel: 'View',
          onAction: () => router.navigate('/budgets'),
        });
      }
    } catch (e) {
      if (e instanceof ValidationError) {
        setErrors(Object.keys(e.fieldErrors).length ? e.fieldErrors : { form: e.message });
      } else if (e instanceof RuleError) {
        setErrors({ form: e.message });
      } else {
        throw e;
      }
    }
  }

  function remove() {
    if (!existing) {
      return;
    }
    deleteTransaction(getDb(), existing.id);
    goBackOr('/');
    showToast({
      message: 'Transaction deleted',
      actionLabel: 'Undo',
      onAction: () => restoreTransaction(getDb(), existing.id),
    });
  }

  const firstError = Object.values(errors)[0];
  const amountColor = type === 'income' ? colors.accent : colors.textPrimary;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => goBackOr('/')}
          style={styles.iconButton}
        >
          <Ionicons name="close" size={24} color={colors.textPrimary} />
        </Pressable>
        <AppText variant="heading" accessibilityRole="header">
          {isEdit ? 'Edit transaction' : 'New transaction'}
        </AppText>
        {isEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete transaction"
            onPress={remove}
            style={styles.iconButton}
          >
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={styles.iconButton} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SegmentedControl
          accessibilityLabel="Transaction type"
          options={TYPE_OPTIONS}
          value={type}
          onChange={changeType}
        />

        <AppText
          numeric
          accessibilityLabel={`Amount ${displayInput(input)} pesos`}
          style={[
            typography.display,
            styles.amount,
            { color: amountColor, fontSize: 40, lineHeight: 48 },
          ]}
        >
          ₱{displayInput(input)}
        </AppText>

        {kind ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            accessibilityRole="radiogroup"
            accessibilityLabel="Category"
          >
            {categories.map((c) => {
              const selected = c.id === selectedCategory;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={c.name}
                  onPress={() => setCategoryId(c.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accentSoft : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={c.icon as ComponentProps<typeof Ionicons>['name']}
                    size={16}
                    color={selected ? colors.accent : colors.textSecondary}
                  />
                  <AppText variant="bodyStrong" tone={selected ? 'textPrimary' : 'textSecondary'}>
                    {c.name}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={styles.row}>
          <SelectChip
            label={type === 'transfer' ? 'From' : 'Wallet'}
            value={type === 'transfer' ? `From ${walletName(walletId)}` : walletName(walletId)}
            icon="wallet-outline"
            onPress={() => setPicker('wallet')}
            error={Boolean(errors.walletId)}
          />
          {type === 'transfer' ? (
            <SelectChip
              label="To"
              value={`To ${walletName(toWalletId)}`}
              icon="arrow-forward"
              onPress={() => setPicker('toWallet')}
              error={Boolean(errors.toWalletId)}
            />
          ) : null}
        </View>

        <View style={[styles.dateRow, { backgroundColor: colors.surface }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            onPress={() => setDay(startOfDay(addDays(day, -1)))}
            style={styles.iconButton}
          >
            <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
          </Pressable>
          <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
            {dayLabel(day)}
          </AppText>
          {isToday ? (
            <View style={styles.iconButton} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next day"
              onPress={() => setDay(startOfDay(addDays(day, 1)))}
              style={styles.iconButton}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>

        <TextInput
          accessibilityLabel="Note"
          value={note}
          onChangeText={setNote}
          placeholder="Add a note, like Jollibee"
          placeholderTextColor={colors.textSecondary}
          maxLength={200}
          style={[
            typography.body,
            styles.note,
            { color: colors.textPrimary, backgroundColor: colors.surface },
          ]}
        />

        <AmountKeypad onKey={onKey} />

        {firstError ? (
          <AppText tone="danger" accessibilityLiveRegion="polite" style={styles.center}>
            {firstError}
          </AppText>
        ) : null}
        <Button label={isEdit ? 'Save changes' : `Save ${type}`} variant="primary" onPress={save} />
      </ScrollView>

      <PickerSheet
        visible={picker !== null}
        title={
          picker === 'toWallet'
            ? 'Move money to'
            : type === 'transfer'
              ? 'Move money from'
              : 'Wallet'
        }
        options={walletOptions}
        selected={picker === 'toWallet' ? toWalletId : walletId}
        onSelect={(value) => {
          if (picker === 'toWallet') {
            setToWalletId(value);
          } else {
            setWalletId(value);
          }
          setErrors({});
        }}
        onClose={() => setPicker(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  iconButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  amount: { textAlign: 'center', marginVertical: spacing.sm },
  chips: { gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  selectChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  flexText: { flex: 1 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.md,
  },
  note: {
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  center: { textAlign: 'center' },
});
