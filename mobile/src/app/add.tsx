import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, radius } from '@/theme/tokens';
import { goBackOr } from '@/lib/navigation';

export default function AddScreen() {
  const { colors } = useTheme();
  return (
    <Screen title="Quick add">
      <EmptyState
        icon="calculator-outline"
        title="Quick add is coming"
        body="The keypad, categories and saving arrive in milestone M2."
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => goBackOr('/')}
        style={[styles.close, { backgroundColor: colors.surfaceRaised }]}
      >
        <AppText variant="bodyStrong">Close</AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  close: {
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
