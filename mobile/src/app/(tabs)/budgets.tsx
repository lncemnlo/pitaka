import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function BudgetsScreen() {
  return (
    <Screen title="Budgets">
      <EmptyState
        icon="pie-chart-outline"
        title="No budgets yet"
        body="Monthly budgets and spending charts arrive in milestone M3."
      />
    </Screen>
  );
}
