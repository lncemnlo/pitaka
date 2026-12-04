import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { MoneyText } from '@/components/money-text';
import type { WalletType } from '@/db/schema';
import { linearGradientStyle } from '@/lib/gradient';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

import { CARD_NETWORK_LABELS, WALLET_TYPE_LABELS } from './wallet-options';
import { PRESET_INK, resolveWalletLook } from './wallet-presets';

export const CARD_ASPECT = 1.6;

type Props = {
  name: string;
  type: WalletType;
  icon: string;
  color: string;
  /** Preset the wallet started from; needed for colour 'brand'. */
  presetId?: string | null;
  /** Bank and credit wallets: shown as plain text (VISA, Mastercard, JCB, AMEX). */
  cardNetwork?: string | null;
  /** Bank and credit wallets: the last 4 digits, shown as '•••• 1234'. */
  last4?: string | null;
  /** Signed balance. For a credit card this is negative when money is owed. */
  balanceCentavos: number;
  /** Credit cards only: limit + balance, when a limit is set. */
  availableCentavos?: number | null;
  hidden?: boolean;
  width: number;
  onPress?: () => void;
};

/** A drawn EMV-style chip: a gold rounded rectangle with contact lines. */
function Chip() {
  return (
    <View style={styles.chip} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.chipLineH} />
      <View style={[styles.chipLineV, { left: 10 }]} />
      <View style={[styles.chipLineV, { right: 10 }]} />
    </View>
  );
}

/**
 * Bank-card style wallet tile (DESIGN.md §6, WalletCard). Plain colours use white text. Colour
 * 'brand' paints the preset's gradient with the preset's ink colour and, for bank and credit
 * wallets, a drawn chip, the masked number and the network name.
 */
export function WalletCard({
  name,
  type,
  icon,
  color,
  presetId = null,
  cardNetwork = null,
  last4 = null,
  balanceCentavos,
  availableCentavos = null,
  hidden = false,
  width,
  onPress,
}: Props) {
  const look = resolveWalletLook(color, presetId);
  const brand = look.brand;
  const ink = brand ? PRESET_INK[brand.ink] : '#FFFFFF';
  const dark = brand?.ink === 'dark';
  const soft = dark ? 'rgba(17,17,17,0.75)' : 'rgba(255,255,255,0.75)';
  const ringColor = dark ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.18)';
  const isCardType = type === 'bank' || type === 'credit';
  const showChip = brand !== null && isCardType;
  const networkLabel =
    showChip && cardNetwork && cardNetwork in CARD_NETWORK_LABELS
      ? CARD_NETWORK_LABELS[cardNetwork as keyof typeof CARD_NETWORK_LABELS]
      : null;
  const masked = showChip && last4 ? `•••• ${last4}` : null;

  const body = (
    <View
      style={[
        styles.card,
        { width, height: width / CARD_ASPECT, backgroundColor: look.solid },
        brand ? linearGradientStyle(brand.from, brand.to) : null,
      ]}
    >
      <View style={[styles.ring, styles.ringOuter, { borderColor: ringColor }]} />
      <View style={[styles.ring, styles.ringInner, { borderColor: ringColor }]} />
      {brand?.accent ? (
        <View style={[styles.accentBar, { backgroundColor: brand.accent }]} />
      ) : null}
      <View style={styles.typeRow}>
        <Ionicons name={icon as ComponentProps<typeof Ionicons>['name']} size={14} color={soft} />
        <AppText variant="caption" style={{ color: soft }}>
          {WALLET_TYPE_LABELS[type]}
        </AppText>
      </View>
      <AppText variant="bodyStrong" style={{ color: ink }} numberOfLines={1}>
        {name}
      </AppText>
      {showChip ? (
        <View style={styles.chipRow}>
          <Chip />
          {masked ? (
            <AppText variant="caption" style={{ color: ink }}>
              {masked}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {networkLabel ? (
        <AppText variant="bodyStrong" style={[styles.network, { color: ink }]}>
          {networkLabel}
        </AppText>
      ) : null}
      <View style={styles.amount}>
        {type === 'credit' ? (
          <>
            {availableCentavos != null ? (
              <View style={styles.line}>
                <AppText variant="caption" style={{ color: soft }}>
                  Available
                </AppText>
                <MoneyText
                  centavos={availableCentavos}
                  hidden={hidden}
                  variant="caption"
                  color={ink}
                />
              </View>
            ) : null}
            <View style={styles.line}>
              <AppText variant="caption" style={{ color: soft }}>
                Owed
              </AppText>
              <MoneyText
                centavos={Math.max(0, -balanceCentavos)}
                hidden={hidden}
                variant="heading"
                color={ink}
                dimCentavos
              />
            </View>
          </>
        ) : (
          <MoneyText
            centavos={balanceCentavos}
            hidden={hidden}
            variant="heading"
            color={ink}
            dimCentavos
          />
        )}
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
  accentBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    width: 34,
    height: 26,
    borderRadius: 5,
    backgroundColor: '#D9B44A',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.3)',
    overflow: 'hidden',
  },
  chipLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 12,
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  chipLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  network: { position: 'absolute', right: spacing.lg, bottom: spacing.md },
  amount: { position: 'absolute', left: spacing.lg, bottom: spacing.md },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
});
