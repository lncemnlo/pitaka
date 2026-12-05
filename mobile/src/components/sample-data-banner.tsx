import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { useDbKind } from '@/db/database-provider';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, spacing } from '@/theme/tokens';

/** Slim bar above the tab screens while the sample (demo) database is open. */
export function SampleDataBanner() {
  const kind = useDbKind();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (kind !== 'demo') {
    return null;
  }

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surfaceRaised, paddingTop: insets.top + spacing.xs },
      ]}
    >
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel="Sample data. Demo mode is on."
        style={styles.message}
      >
        <Ionicons name="flask-outline" size={18} color={colors.textPrimary} />
        <AppText variant="caption" style={styles.label}>
          Sample data - demo mode is on
        </AppText>
      </View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Turn off demo mode"
        onPress={() => router.push('/demo-mode')}
        style={styles.link}
      >
        <AppText variant="caption" style={styles.linkText}>
          Turn off
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
    gap: spacing.md,
  },
  message: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flexShrink: 1 },
  link: { minHeight: minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm },
  linkText: { textDecorationLine: 'underline' },
});
