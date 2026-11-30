import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function HomeScreen() {
  return (
    <Screen title="Pitaka">
      <EmptyState
        icon="wallet-outline"
        title="Your wallets will live here"
        body="Balances, wallet cards and this month's spending arrive in milestone M1."
      />
    </Screen>
  );
}
