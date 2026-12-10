import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import type { Bill } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { BillRow } from '@/features/bills/bill-row';
import { isPaidFor, listBills, markBillPaid } from '@/features/bills/bill-repo';
import { PayBillSheet } from '@/features/bills/pay-bill-sheet';
import { ReminderPermissionCard } from '@/features/bills/reminder-permission-card';
import { listCategories } from '@/features/categories/category-repo';
import { useHideAmounts } from '@/features/settings/use-hide-amounts';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { monthLabel, monthOf } from '@/lib/dates';
import { spacing } from '@/theme/tokens';

export default function BillsScreen() {
  const [hidden] = useHideAmounts();
  const toast = useToast();
  const [now] = useState(() => Date.now());
  // Only the current month: a bill stores just its last paid month.
  const month = monthOf(now);
  const [paying, setPaying] = useState<Bill | null>(null);

  const bills = useDbQuery(
    (d) => listBills(d, { includeInactive: true }),
    ['bills', 'transactions'],
  );
  const wallets = useDbQuery((d) => listWalletBalances(d).filter((w) => !w.archived), ['wallets']);
  const categories = useDbQuery((d) => listCategories(d, 'expense'), ['categories']);
  const active = bills.filter((b) => b.active);
  const turnedOff = bills.filter((b) => !b.active);

  const open = (bill: Bill) => router.push({ pathname: '/bills/[id]', params: { id: bill.id } });

  const row = (bill: Bill) => (
    <BillRow
      key={bill.id}
      bill={bill}
      month={month}
      paid={isPaidFor(bill, month)}
      now={now}
      hidden={hidden}
      onPress={() => open(bill)}
      onMarkPaid={() => setPaying(bill)}
    />
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Bills' }} />
      <AppText variant="caption" tone="textSecondary">
        {monthLabel(month)}
      </AppText>

      {active.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No bills yet"
          body={
            turnedOff.length > 0
              ? 'All your bills are turned off. They are listed below.'
              : 'Add rent, electricity or a subscription to see when it is due.'
          }
        />
      ) : (
        <>
          <ReminderPermissionCard />
          <View style={styles.list}>{active.map(row)}</View>
        </>
      )}
      <Button label="Add a bill" icon="add" onPress={() => router.push('/bills/new')} />

      {turnedOff.length > 0 ? (
        <View style={styles.list}>
          <AppText variant="caption" tone="textSecondary" style={styles.section}>
            Turned off
          </AppText>
          {turnedOff.map(row)}
        </View>
      ) : null}

      <PayBillSheet
        bill={paying}
        wallets={wallets}
        categories={categories}
        onClose={() => setPaying(null)}
        onSave={(values) => {
          if (!paying) {
            return;
          }
          markBillPaid(getDb(), paying.id, month, values);
          toast({ message: `${paying.name} marked as paid` });
          setPaying(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  section: { marginTop: spacing.md },
});
