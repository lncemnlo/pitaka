import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { useTheme, type ThemePreference } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Match phone' },
];

export default function ThemeScreen() {
  const { colors, preference, setPreference } = useTheme();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Theme' }} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={styles.group}>
        {OPTIONS.map(({ value, label }) => {
          const selected = preference === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              onPress={() => setPreference(value)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
              ]}
            >
              <AppText variant="bodyStrong" style={styles.label}>
                {label}
              </AppText>
              {selected ? <Ionicons name="checkmark" size={22} color={colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption" tone="textSecondary">
        Match phone follows your phone&apos;s dark mode setting.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  label: { flex: 1 },
});
