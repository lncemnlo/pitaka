import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { spacing } from '@/theme/tokens';

export default function MoreScreen() {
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
      </View>
      <AppText variant="caption" tone="textMuted" style={styles.note}>
        App lock, export and theme settings arrive in milestone M4. Budgets and the monthly summary
        are on the Budgets tab.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  note: { marginTop: spacing.sm },
});
