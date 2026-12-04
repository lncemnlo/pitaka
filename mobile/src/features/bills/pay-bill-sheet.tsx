import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PickerSheet } from '@/components/picker-sheet';
import { TextField } from '@/components/text-field';
import type { Bill } from '@/db/schema';
import { ValidationError } from '@/lib/errors';
import { centavosToInput, parsePesoInput } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

import { PickerField, toPickerOptions, type Choice } from './bill-form';
import type { BillPaymentOverrides } from './bill-repo';

/** What the sheet hands to markBillPaid: the four editable fields. */
export type PaymentValues = Required<
  Pick<BillPaymentOverrides, 'amountCentavos' | 'walletId' | 'categoryId' | 'note'>
>;

type Props = {
  /** The bill being paid; null keeps the sheet closed. */
  bill: Bill | null;
  wallets: readonly Choice[];
  /** Expense categories only. */
  categories: readonly Choice[];
  /** Record the payment (markBillPaid). Throw ValidationError to show a message in the sheet. */
  onSave: (values: PaymentValues) => void;
  onClose: () => void;
};

type FormProps = Pick<Props, 'wallets' | 'categories' | 'onSave'> & { bill: Bill };

/** FR-11: a sheet prefilled from the bill. Every field can be changed before saving. */
export function PayBillSheet({ bill, wallets, categories, onSave, onClose }: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={bill !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        {/* Mounted only while open, so every opening starts from the bill's values. */}
        {bill ? (
          <PayForm
            key={bill.id}
            bill={bill}
            wallets={wallets}
            categories={categories}
            onSave={onSave}
          />
        ) : null}
      </View>
    </Modal>
  );
}

function PayForm({ bill, wallets, categories, onSave }: FormProps) {
  const [amount, setAmount] = useState(centavosToInput(bill.amountCentavos));
  const [walletId, setWalletId] = useState(bill.walletId);
  const [categoryId, setCategoryId] = useState(bill.categoryId);
  const [note, setNote] = useState(bill.name);
  const [open, setOpen] = useState<'wallet' | 'category' | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  function save() {
    setErrors({});
    setFormError('');
    const amountCentavos = parsePesoInput(amount);
    if (amountCentavos === null) {
      setErrors({ amountCentavos: 'Enter an amount like 1,500 or 1500.50' });
      return;
    }
    try {
      onSave({ amountCentavos, walletId, categoryId, note });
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
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <AppText variant="heading" accessibilityRole="header">
        Mark {bill.name} as paid
      </AppText>
      <AppText variant="caption" tone="textSecondary">
        This adds an expense to Transactions. You can change anything first.
      </AppText>
      <TextField
        label="Amount paid"
        value={amount}
        onChangeText={(text) => {
          setAmount(text);
          setErrors(({ amountCentavos: _removed, ...rest }) => rest);
        }}
        placeholder="0.00"
        prefix="₱"
        keyboardType="decimal-pad"
        error={errors.amountCentavos}
      />
      <PickerField
        label="Paid from"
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
      <TextField
        label="Note"
        value={note}
        onChangeText={(text) => {
          setNote(text);
          setErrors(({ note: _removed, ...rest }) => rest);
        }}
        maxLength={200}
        error={errors.note}
      />
      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button label="Save" variant="primary" onPress={save} />

      <PickerSheet
        visible={open === 'wallet'}
        title="Paid from"
        options={toPickerOptions(wallets)}
        selected={walletId}
        onSelect={(id) => {
          setWalletId(id);
          setErrors(({ walletId: _removed, ...rest }) => rest);
        }}
        onClose={() => setOpen(null)}
      />
      <PickerSheet
        visible={open === 'category'}
        title="Choose a category"
        options={toPickerOptions(categories)}
        selected={categoryId}
        onSelect={(id) => {
          setCategoryId(id);
          setErrors(({ categoryId: _removed, ...rest }) => rest);
        }}
        onClose={() => setOpen(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: spacing.sm },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
});
