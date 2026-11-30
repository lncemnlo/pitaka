import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

export type PickerOption = {
  value: string;
  label: string;
  subtitle?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Background behind the icon, e.g. a wallet's card colour. */
  iconBackground?: string;
};

type Props = {
  visible: boolean;
  title: string;
  options: readonly PickerOption[];
  selected?: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
};

/** Bottom sheet with a list of choices (DESIGN.md §6, Sheet). */
export function PickerSheet({ visible, title, options, selected, onSelect, onClose }: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        <ScrollView contentContainerStyle={styles.list}>
          {options.map((option) => {
            const isSelected = option.value === selected;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={option.label}
                onPress={() => {
                  onSelect(option.value);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: isSelected
                      ? colors.accentSoft
                      : pressed
                        ? colors.surfaceRaised
                        : 'transparent',
                  },
                ]}
              >
                {option.icon ? (
                  <View
                    style={[
                      styles.icon,
                      { backgroundColor: option.iconBackground ?? colors.surfaceRaised },
                    ]}
                  >
                    <Ionicons
                      name={option.icon}
                      size={18}
                      color={option.iconBackground ? '#FFFFFF' : colors.textSecondary}
                    />
                  </View>
                ) : null}
                <View style={styles.text}>
                  <AppText variant="bodyStrong">{option.label}</AppText>
                  {option.subtitle ? (
                    <AppText variant="caption" tone="textSecondary">
                      {option.subtitle}
                    </AppText>
                  ) : null}
                </View>
                {isSelected ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    maxHeight: '70%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    paddingBottom: spacing.xl,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: spacing.sm },
  title: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  list: { paddingHorizontal: spacing.sm },
  row: {
    minHeight: minTouchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
});
