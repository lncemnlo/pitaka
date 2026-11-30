import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

type Props = {
  title: string;
  subtitle?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Background behind the icon (e.g. a wallet's card colour). */
  iconBackground?: string;
  right?: ReactNode;
  onPress?: () => void;
  muted?: boolean;
};

export function ListRow({ title, subtitle, icon, iconBackground, right, onPress, muted }: Props) {
  const { colors } = useTheme();
  const content = (
    <>
      {icon ? (
        <View style={[styles.icon, { backgroundColor: iconBackground ?? colors.surfaceRaised }]}>
          <Ionicons
            name={icon}
            size={18}
            color={iconBackground ? '#FFFFFF' : colors.textSecondary}
          />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText variant="bodyStrong" tone={muted ? 'textSecondary' : 'textPrimary'}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, { backgroundColor: colors.surface }]}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
