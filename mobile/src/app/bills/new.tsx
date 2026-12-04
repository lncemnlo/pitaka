import { Stack } from 'expo-router';

import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { BillForm } from '@/features/bills/bill-form';
import { createBill } from '@/features/bills/bill-repo';
import { listCategories } from '@/features/categories/category-repo';
import { listWalletBalances } from '@/features/wallets/wallet-repo';
import { goBackOr } from '@/lib/navigation';

export default function NewBillScreen() {
  const wallets = useDbQuery((d) => listWalletBalances(d).filter((w) => !w.archived), ['wallets']);
  const categories = useDbQuery((d) => listCategories(d, 'expense'), ['categories']);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'New bill' }} />
      <BillForm
        submitLabel="Add bill"
        wallets={wallets}
        categories={categories}
        onSubmit={(input) => {
          createBill(getDb(), input);
          goBackOr('/bills');
        }}
      />
    </Screen>
  );
}
