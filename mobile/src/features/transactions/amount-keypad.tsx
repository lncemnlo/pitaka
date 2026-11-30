import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { KEYPAD_LAYOUT, type KeypadKey } from '@/lib/keypad';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

const KEY_HEIGHT = 52;

/** 3×4 number pad for Quick add (DESIGN.md §6, AmountKeypad). */
export function AmountKeypad({ onKey }: { onKey: (key: KeypadKey) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.grid} accessibilityLabel="Amount keypad">
      {KEYPAD_LAYOUT.map((key) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={key === 'back' ? 'Delete digit' : key === '.' ? 'Decimal point' : key}
          onPress={() => onKey(key)}
          style={({ pressed }) => [
            styles.key,
            { backgroundColor: pressed ? colors.border : colors.surfaceRaised },
          ]}
        >
          {key === 'back' ? (
            <Ionicons name="backspace-outline" size={22} color={colors.textPrimary} />
          ) : (
            <AppText variant="title">{key}</AppText>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  key: {
    flexBasis: '31%',
    flexGrow: 1,
    height: KEY_HEIGHT,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
