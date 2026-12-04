import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { linearGradientStyle } from '@/lib/gradient';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

type IconChoice<T extends string> = { value: T; icon: IconName; label: string };
/** `gradientTo` makes the swatch a diagonal gradient from `color` to `gradientTo`. */
type ColorChoice<T extends string> = {
  value: T;
  color: string;
  label: string;
  gradientTo?: string;
};

/** A grid of icons to pick one from. */
export function IconPicker<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly IconChoice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
        {choices.map((choice) => {
          const selected = choice.value === value;
          return (
            <Pressable
              key={choice.value}
              accessibilityRole="radio"
              accessibilityLabel={choice.label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(choice.value)}
              style={[
                styles.cell,
                {
                  backgroundColor: selected ? colors.accentSoft : colors.surfaceRaised,
                  borderColor: selected ? colors.accent : 'transparent',
                },
              ]}
            >
              <Ionicons
                name={choice.icon}
                size={22}
                color={selected ? colors.accent : colors.textSecondary}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A row of colour swatches to pick one from. */
export function SwatchPicker<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly ColorChoice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
        {choices.map((choice) => {
          const selected = choice.value === value;
          return (
            <Pressable
              key={choice.value}
              accessibilityRole="radio"
              accessibilityLabel={choice.label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(choice.value)}
              style={[styles.swatchRing, { borderColor: selected ? colors.accent : 'transparent' }]}
            >
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: choice.color },
                  choice.gradientTo ? linearGradientStyle(choice.color, choice.gradientTo) : null,
                ]}
              >
                {selected ? <Ionicons name="checkmark" size={20} color="#FFFFFF" /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A wrapping row of text chips to pick one from; use when a segmented control won't fit. */
export function ChipRow<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
      {choices.map((choice) => {
        const selected = choice.value === value;
        return (
          <Pressable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityLabel={choice.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(choice.value)}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? colors.accentSoft : colors.surfaceRaised,
                borderColor: selected ? colors.accent : 'transparent',
              },
            ]}
          >
            <AppText variant="bodyStrong" tone={selected ? 'textPrimary' : 'textSecondary'}>
              {choice.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  chip: {
    minHeight: minTouchTarget,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 48 dp ring keeps the touch target; six fit in a 343 dp row (6 × 48 + 5 × 8 = 328).
  swatchRing: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: minTouchTarget / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: minTouchTarget - 10,
    height: minTouchTarget - 10,
    borderRadius: (minTouchTarget - 10) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
