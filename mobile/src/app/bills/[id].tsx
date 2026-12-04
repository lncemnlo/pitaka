import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { BillForm } from '@/features/bills/bill-form';
import { StatusChip } from '@/features/bills/bill-row';
import {
  deleteBill,
  isPaidFor,
  listBills,
  markBillPaid,
  setBillActive,
  unmarkBillPaid,
  updateBill,
} from '@/features/bills/bill-repo';
import { billStatus, daysUntilDue } from '@/features/bills/due-dates';
import { PayBillSheet } from '@/features/bills/pay-bill-sheet';
import { listCategories } from '@/features/categories/category-repo';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { monthLabel, monthOf } from '@/lib/dates';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, spacing } from '@/theme/tokens';

export default function EditBillScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [now] = useState(() => Date.now());
  // Only the current month: a bill stores just its last paid month.
  const month = monthOf(now);

  const bills = useDbQuery((d) => listBills(d, { includeInactive: true }), ['bills'], id);
  const wallets = useDbQuery((d) => listWalletBalances(d).filter((w) => !w.archived), ['wallets']);
  const categories = useDbQuery((d) => listCategories(d, 'expense'), ['categories']);
  const bill = bills.find((b) => b.id === id);

  const [paying, setPaying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);

  if (!bill) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Edit bill' }} />
        <EmptyState
          icon="alert-circle-outline"
          title="Bill not found"
          body="It may have been deleted."
        />
      </Screen>
    );
  }

  const paid = isPaidFor(bill, month);
  const status = billStatus({
    dueDay: bill.dueDay,
    noticeDays: bill.remindDaysBefore,
    month,
    paid,
    now,
  });

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Edit bill' }} />

      {bill.active ? (
        <View style={styles.statusRow}>
          <AppText tone="textSecondary">{monthLabel(month)}</AppText>
          <StatusChip status={status} days={daysUntilDue(bill.dueDay, month, now)} />
        </View>
      ) : null}
      {bill.active ? (
        paid ? (
          <Button
            label="Undo paid"
            icon="arrow-undo-outline"
            onPress={() => setConfirmUndo(true)}
          />
        ) : (
          <Button
            label="Mark as paid"
            icon="checkmark"
            variant="primary"
            onPress={() => setPaying(true)}
          />
        )
      ) : null}

      <BillForm
        key={bill.id}
        submitLabel="Save changes"
        wallets={wallets}
        categories={categories}
        initial={{
          name: bill.name,
          amountCentavos: bill.amountCentavos,
          walletId: bill.walletId,
          categoryId: bill.categoryId,
          dueDay: bill.dueDay,
          remindDaysBefore: bill.remindDaysBefore,
        }}
        onSubmit={(input) => {
          updateBill(getDb(), bill.id, input);
          goBackOr('/bills');
        }}
      />

      <View style={styles.actions}>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <AppText variant="bodyStrong">Active</AppText>
            <AppText variant="caption" tone="textSecondary">
              Turn off to stop showing this bill in the list. Its history is kept.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Active"
            value={bill.active}
            onValueChange={(value) => setBillActive(getDb(), bill.id, value)}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>
        <Button
          label="Delete bill"
          icon="trash-outline"
          variant="destructive"
          onPress={() => setConfirmDelete(true)}
        />
      </View>

      <PayBillSheet
        bill={paying ? bill : null}
        wallets={wallets}
        categories={categories}
        onClose={() => setPaying(false)}
        onSave={(values) => {
          markBillPaid(getDb(), bill.id, month, values);
          toast({ message: `${bill.name} marked as paid` });
          setPaying(false);
        }}
      />

      <ConfirmDialog
        visible={confirmUndo}
        title="Undo paid?"
        body="The expense stays in Transactions. Delete it there if it was a mistake."
        confirmLabel="Undo paid"
        onCancel={() => setConfirmUndo(false)}
        onConfirm={() => {
          setConfirmUndo(false);
          unmarkBillPaid(getDb(), bill.id);
          toast({ message: `${bill.name} is no longer marked as paid` });
        }}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={`Delete ${bill.name}?`}
        body="This removes the bill. Expenses you already recorded stay in Transactions."
        confirmLabel="Delete bill"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteBill(getDb(), bill.id);
          goBackOr('/bills');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { gap: spacing.md, marginTop: spacing.lg },
  switchRow: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  switchText: { flex: 1 },
});
