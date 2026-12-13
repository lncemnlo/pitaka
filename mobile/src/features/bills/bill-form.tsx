import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/choice-grid';
import { PickerSheet, type PickerOption } from '@/components/picker-sheet';
import { TextField } from '@/components/text-field';
import { ValidationError } from '@/lib/errors';
import { centavosToInput, parsePesoInput } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

import type { BillInput } from './bill-repo';

/** A wallet or category the person can choose (archived ones are filtered out by the caller). */
export type Choice = { id: string; name: string; icon: string };

export function toPickerOptions(choices: readonly Choice[]): PickerOption[] {
  return choices.map((c) => ({
    value: c.id,
    label: c.name,
    icon: c.icon as ComponentProps<typeof Ionicons>['name'],
  }));
}

/** A field that looks like the text fields but opens a PickerSheet. */
export function PickerField({
  label,
  valueLabel,
  placeholder,
  error,
  hint,
  onPress,
}: {
  label: string;
  valueLabel?: string;
  placeholder: string;
  error?: string;
  hint?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${valueLabel ?? 'not chosen'}`}
        onPress={onPress}
        style={[
          styles.picker,
          {
            backgroundColor: colors.surfaceRaised,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      >
        <AppText tone={valueLabel ? 'textPrimary' : 'textSecondary'} style={styles.pickerText}>
          {valueLabel ?? placeholder}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" tone="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const DAY_OPTIONS: PickerOption[] = Array.from({ length: 31 }, (_, i) => ({
  value: String(i + 1),
  label: `Day ${i + 1}`,
}));

const REMIND_CHOICES = Array.from({ length: 8 }, (_, i) => ({
  value: String(i),
  label: i === 0 ? 'Same day' : i === 1 ? '1 day' : `${i} days`,
}));

type Props = {
  initial?: BillInput;
  wallets: readonly Choice[];
  /** Expense categories only. */
  categories: readonly Choice[];
  submitLabel: string;
  /** Save the bill. Throw ValidationError to show messages. */
  onSubmit: (input: BillInput) => void;
};

const EMPTY: BillInput = {
  name: '',
  amountCentavos: 0,
  walletId: '',
  categoryId: '',
  dueDay: 1,
  remindDaysBefore: 1,
};

type Open = 'wallet' | 'category' | 'day' | null;

export function BillForm({ initial = EMPTY, wallets, categories, submitLabel, onSubmit }: Props) {
  const [name, setName] = useState(initial.name);
  const [amount, setAmount] = useState(centavosToInput(initial.amountCentavos));
  const [walletId, setWalletId] = useState(initial.walletId);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [dueDay, setDueDay] = useState(initial.dueDay);
  const [remind, setRemind] = useState(initial.remindDaysBefore);
  const [open, setOpen] = useState<Open>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  /** An error disappears as soon as the user edits that field. */
  function clearError(field: string) {
    setErrors((current) => {
      if (!(field in current)) {
        return current;
      }
      const { [field]: _removed, ...rest } = current;
      return rest;
    });
  }

  function submit() {
    setErrors({});
    setFormError('');
    const typed = amount.trim() === '' ? 0 : parsePesoInput(amount);
    if (typed === null) {
      setErrors({ amountCentavos: 'Enter an amount like 1,500 or 1500.50' });
      return;
    }
    try {
      onSubmit({
        name,
        amountCentavos: typed,
        walletId,
        categoryId,
        dueDay,
        remindDaysBefore: remind,
      });
    } catch (e) {
      if (e instanceof ValidationError) {
        setErrors(e.fieldErrors);
        if (Object.keys(e.fieldErrors).length === 0) {
          setFormError(e.message);
        }
      } else {
        throw e;
      }
    }
  }

  return (
    <View style={styles.form}>
      <TextField
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearError('name');
        }}
        placeholder="Electricity"
        maxLength={60}
        error={errors.name}
      />

      <TextField
        label="Amount"
        value={amount}
        onChangeText={(text) => {
          setAmount(text);
          clearError('amountCentavos');
        }}
        placeholder="0.00"
        prefix="₱"
        keyboardType="decimal-pad"
        error={errors.amountCentavos}
      />

      <PickerField
        label="Wallet"
        valueLabel={wallets.find((w) => w.id === walletId)?.name}
        placeholder="Choose a wallet"
        error={errors.walletId}
        onPress={() => setOpen('wallet')}
      />

      <PickerField
        label="Category"
        valueLabel={categories.find((c) => c.id === categoryId)?.name}
        placeholder="Choose a category"
        error={errors.categoryId}
        onPress={() => setOpen('category')}
      />

      <PickerField
        label="Due day"
        valueLabel={`Day ${dueDay}`}
        placeholder="Choose a day"
        hint="Short months use the last day"
        error={errors.dueDay}
        onPress={() => setOpen('day')}
      />

      <View style={styles.field}>
        <AppText variant="caption" tone="textSecondary">
          Remind me before it is due
        </AppText>
        <ChipRow
          label="Remind me before it is due"
          choices={REMIND_CHOICES}
          value={String(remind)}
          onChange={(value) => {
            setRemind(Number(value));
            clearError('remindDaysBefore');
          }}
        />
        {errors.remindDaysBefore ? (
          <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {errors.remindDaysBefore}
          </AppText>
        ) : null}
      </View>

      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button label={submitLabel} variant="primary" onPress={submit} />

      <PickerSheet
        visible={open === 'wallet'}
        title="Choose a wallet"
        options={toPickerOptions(wallets)}
        selected={walletId}
        onSelect={(id) => {
          setWalletId(id);
          clearError('walletId');
        }}
        onClose={() => setOpen(null)}
        emptyText="No wallets yet. Add one from More first."
      />
      <PickerSheet
        visible={open === 'category'}
        title="Choose a category"
        options={toPickerOptions(categories)}
        selected={categoryId}
        onSelect={(id) => {
          setCategoryId(id);
          clearError('categoryId');
        }}
        onClose={() => setOpen(null)}
      />
      <PickerSheet
        visible={open === 'day'}
        title="Due day"
        options={DAY_OPTIONS}
        selected={String(dueDay)}
        onSelect={(value) => {
          setDueDay(Number(value));
          clearError('dueDay');
        }}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  field: { gap: spacing.xs },
  picker: {
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pickerText: { flex: 1 },
});
