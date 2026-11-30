import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

type Props = {
  label: string;
  onPress: () => void;
  /** One primary button per screen (DESIGN.md §6). */
  variant?: 'primary' | 'secondary' | 'destructive';
  icon?: ComponentProps<typeof Ionicons>['name'];
  accessibilityHint?: string;
};

export function Button({ label, onPress, variant = 'secondary', icon, accessibilityHint }: Props) {
  const { colors } = useTheme();
  const background =
    variant === 'primary'
      ? colors.accent
      : variant === 'destructive'
        ? colors.dangerSoft
        : colors.surfaceRaised;
  const foreground =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'destructive'
        ? colors.danger
        : colors.textPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={styles.row}>
        {icon ? <Ionicons name={icon} size={18} color={foreground} /> : null}
        <AppText variant="bodyStrong" style={{ color: foreground }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
