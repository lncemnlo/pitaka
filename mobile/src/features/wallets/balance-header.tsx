import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { MoneyText } from '@/components/money-text';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget } from '@/theme/tokens';

type Props = { totalCentavos: number; hidden: boolean; onToggleHidden: () => void };

export function BalanceHeader({ totalCentavos, hidden, onToggleHidden }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <AppText tone="textSecondary">Total balance</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'}
          onPress={onToggleHidden}
          hitSlop={8}
          style={styles.eye}
        >
          <Ionicons
            name={hidden ? 'eye-off-outline' : 'eye-outline'}
            size={20}
            color={colors.textSecondary}
          />
        </Pressable>
      </View>
      <MoneyText centavos={totalCentavos} hidden={hidden} variant="display" dimCentavos />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eye: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
