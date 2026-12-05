import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { useDbKind } from '@/db/database-provider';
import { spacing } from '@/theme/tokens';

export default function MoreScreen() {
  const isDemo = useDbKind() === 'demo';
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
          title="Demo mode"
          subtitle={isDemo ? 'On - showing sample data' : 'Try Pitaka with a sample month'}
          icon="flask-outline"
          onPress={() => router.push('/demo-mode')}
        />
      </View>
      <AppText variant="caption" tone="textMuted" style={styles.note}>
        Theme settings arrive in milestone M4. Budgets and the monthly summary are on the Budgets
        tab.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  note: { marginTop: spacing.sm },
});
