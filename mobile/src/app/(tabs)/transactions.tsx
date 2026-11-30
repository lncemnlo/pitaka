import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function TransactionsScreen() {
  return (
    <Screen title="Transactions">
      <EmptyState
        icon="list-outline"
        title="No transactions yet"
        body="Logging, search and filters arrive in milestone M2."
      />
    </Screen>
  );
}
