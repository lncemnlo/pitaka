import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { apiUrl } from '@/features/account/api';
import { versionLabel } from '@/features/about/version';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

const SOURCE_URL = 'https://github.com/lncemnlo/pitaka';

const OFFLINE_POINTS = [
  'Everything is stored only on this phone, in a local database.',
  'Nothing is sent anywhere. There is no account yet.',
];

const ACCOUNT_POINTS = [
  'Everything is stored on this phone, in a local database.',
  'Nothing is sent anywhere unless you sign in. Then a copy is kept on the Pitaka server, so your phones match.',
];

const DATA_POINTS = [
  'Export saves a CSV only when you choose to share it.',
  'Uninstalling the app deletes your data, so export first if you want a copy.',
  "App lock uses your phone's own fingerprint, face or PIN. Pitaka never sees them.",
  'Bill reminders are scheduled on the phone.',
];

export default function AboutScreen() {
  const { colors } = useTheme();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'About' }} />
      <View style={styles.block}>
        <AppText variant="title">Pitaka</AppText>
        <AppText variant="body" tone="textSecondary">
          A simple money tracker for wallets, budgets and bills.
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {versionLabel(Constants.expoConfig?.version)}
        </AppText>
      </View>

      <View style={styles.block}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          Your data
        </AppText>
        {[...(apiUrl() ? ACCOUNT_POINTS : OFFLINE_POINTS), ...DATA_POINTS].map((point) => (
          <AppText key={point} variant="body" tone="textSecondary">
            {point}
          </AppText>
        ))}
      </View>

      <View style={styles.block}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          Made by
        </AppText>
        <AppText variant="body" tone="textSecondary">
          Built by Lance Manalo as a portfolio project.
        </AppText>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Source code"
          accessibilityHint="Opens the project on GitHub"
          onPress={() => {
            void Linking.openURL(SOURCE_URL);
          }}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
          ]}
        >
          <View style={styles.rowText}>
            <AppText variant="bodyStrong">Source code</AppText>
            <AppText variant="caption" tone="textSecondary">
              github.com/lncemnlo/pitaka
            </AppText>
          </View>
          <Ionicons name="open-outline" size={18} color={colors.textMuted} />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  row: {
    minHeight: minTouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  rowText: { flex: 1, gap: 2 },
});
