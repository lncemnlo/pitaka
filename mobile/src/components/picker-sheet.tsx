import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

export type PickerOption = {
  value: string;
  label: string;
  subtitle?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Background behind the icon, e.g. a wallet's card colour. */
  iconBackground?: string;
  /** Heading shown above the first option of each run of options with the same section. */
  section?: string;
};

type Props = {
  visible: boolean;
  title: string;
  options: readonly PickerOption[];
  selected?: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
  /** Shows a search box. The caller filters `options` from `value`. */
  search?: { value: string; onChange: (text: string) => void; placeholder: string };
  /** Shown above the list when `options` is empty. */
  emptyText?: string;
};

/** Bottom sheet with a list of choices (DESIGN.md §6, Sheet). */
export function PickerSheet({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  search,
  emptyText,
}: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {search ? (
          <TextInput
            accessibilityLabel={search.placeholder}
            value={search.value}
            onChangeText={search.onChange}
            placeholder={search.placeholder}
            placeholderTextColor={colors.textSecondary}
            autoCorrect={false}
            style={[
              styles.search,
              typography.body,
              { backgroundColor: colors.surfaceRaised, color: colors.textPrimary },
            ]}
          />
        ) : null}
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {options.length === 0 && emptyText ? (
            <AppText tone="textSecondary" style={styles.empty}>
              {emptyText}
            </AppText>
          ) : null}
          {options.map((option, index) => {
            const isSelected = option.value === selected;
            const showSection = option.section && option.section !== options[index - 1]?.section;
            return (
              <View key={option.value}>
                {showSection ? (
                  <AppText variant="caption" tone="textSecondary" style={styles.section}>
                    {option.section}
                  </AppText>
                ) : null}
                <Pressable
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
                  {isSelected ? (
                    <Ionicons name="checkmark" size={20} color={colors.accent} />
                  ) : null}
                </Pressable>
              </View>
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
  search: {
    minHeight: minTouchTarget,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  list: { paddingHorizontal: spacing.sm },
  section: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xs },
  empty: { paddingHorizontal: spacing.md, paddingVertical: spacing.md },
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
