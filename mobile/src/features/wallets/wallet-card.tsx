import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { MoneyText } from '@/components/money-text';
import type { WalletType } from '@/db/schema';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

import { WALLET_TYPE_LABELS, walletColorHex } from './wallet-options';

export const CARD_ASPECT = 1.6;

type Props = {
  name: string;
  type: WalletType;
  icon: string;
  color: string;
  balanceCentavos: number;
  hidden?: boolean;
  width: number;
  onPress?: () => void;
};

/** Bank-card style wallet tile (DESIGN.md §6, WalletCard). Text is white on every card colour. */
export function WalletCard({
  name,
  type,
  icon,
  color,
  balanceCentavos,
  hidden = false,
  width,
  onPress,
}: Props) {
  const body = (
    <View
      style={[
        styles.card,
        { width, height: width / CARD_ASPECT, backgroundColor: walletColorHex(color) },
      ]}
    >
      <View style={[styles.ring, styles.ringOuter]} />
      <View style={[styles.ring, styles.ringInner]} />
      <View style={styles.typeRow}>
        <Ionicons
          name={icon as ComponentProps<typeof Ionicons>['name']}
          size={14}
          color="rgba(255,255,255,0.75)"
        />
        <AppText variant="caption" style={styles.typeLabel}>
          {WALLET_TYPE_LABELS[type]}
        </AppText>
      </View>
      <AppText variant="bodyStrong" style={styles.white} numberOfLines={1}>
        {name}
      </AppText>
      <View style={styles.amount}>
        <MoneyText
          centavos={balanceCentavos}
          hidden={hidden}
          variant="heading"
          color="#FFFFFF"
          dimCentavos
        />
      </View>
    </View>
  );

  if (!onPress) {
    return body;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${WALLET_TYPE_LABELS[type]} wallet`}
      accessibilityHint="Opens this wallet"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
    >
      {body}
    </Pressable>
  );
}

export function AddWalletCard({ width, onPress }: { width: number; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add wallet"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        styles.addCard,
        {
          width,
          height: width / CARD_ASPECT,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name="add" size={24} color={colors.textSecondary} />
      <AppText tone="textSecondary">Add wallet</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.lg,
    overflow: 'hidden',
    gap: 2,
  },
  addCard: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  ringOuter: { width: 150, height: 150, right: -55, top: -60 },
  ringInner: { width: 100, height: 100, right: -30, top: -35 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeLabel: { color: 'rgba(255,255,255,0.75)' },
  white: { color: '#FFFFFF' },
  amount: { position: 'absolute', left: spacing.lg, bottom: spacing.md },
});
