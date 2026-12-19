import Constants from 'expo-constants';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { useDbKind } from '@/db/database-provider';
import { apiUrl } from '@/features/account/api';
import { useAccount } from '@/features/account/session';
import { versionLabel } from '@/features/about/version';
import { useTheme, type ThemePreference } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

const THEME_LABELS: Record<ThemePreference, string> = {
  dark: 'Dark',
  light: 'Light',
  system: 'Match phone',
};

export default function MoreScreen() {
  const isDemo = useDbKind() === 'demo';
  const { preference } = useTheme();
  const account = useAccount();
  return (
    <Screen title="More">
      <View style={styles.list}>
        <ListRow
          title="Wallets"
          subtitle="Cash, e-wallets and bank accounts"
          icon="wallet-outline"
          onPress={() => router.push('/wallets')}
        />
        <ListRow
          title="Categories"
          subtitle="Add, rename or hide categories"
          icon="pricetags-outline"
          onPress={() => router.push('/categories')}
        />
        <ListRow
          title="Bills"
          subtitle="Due dates, reminders and payments"
          icon="receipt-outline"
          onPress={() => router.push('/bills')}
        />
        {apiUrl() ? (
          <ListRow
            title="Account and sync"
            subtitle={
              account.status === 'signed-in' ? account.account.email : 'Same data on every phone'
            }
            icon="cloud-outline"
            onPress={() => router.push('/account')}
          />
        ) : null}
        <ListRow
          title="Backup"
          subtitle="Save everything to a file, or restore it"
          icon="archive-outline"
          onPress={() => router.push('/backup')}
        />
        <ListRow
          title="Export"
          subtitle="Save your transactions as a CSV file"
          icon="share-outline"
          onPress={() => router.push('/export')}
        />
        <ListRow
          title="App lock"
          subtitle="Fingerprint, face or device PIN"
          icon="lock-closed-outline"
          onPress={() => router.push('/app-lock')}
        />
        <ListRow
          title="Theme"
          subtitle={THEME_LABELS[preference]}
          icon="contrast-outline"
          onPress={() => router.push('/theme')}
        />
        <ListRow
          title="Demo mode"
          subtitle={isDemo ? 'On - showing sample data' : 'Try Pitaka with a sample month'}
          icon="flask-outline"
          onPress={() => router.push('/demo-mode')}
        />
        <ListRow
          title="About Pitaka"
          subtitle={`${versionLabel(Constants.expoConfig?.version)} and privacy`}
          icon="information-circle-outline"
          onPress={() => router.push('/about')}
        />
      </View>
      <AppText variant="caption" tone="textSecondary" style={styles.note}>
        Budgets and the monthly summary are on the Budgets tab.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  note: { marginTop: spacing.sm },
});
