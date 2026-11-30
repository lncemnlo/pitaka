import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function MoreScreen() {
  return (
    <Screen title="More">
      <EmptyState
        icon="settings-outline"
        title="Settings come later"
        body="Wallets, categories, bills, app lock and export arrive in milestones M1 to M4."
      />
    </Screen>
  );
}
