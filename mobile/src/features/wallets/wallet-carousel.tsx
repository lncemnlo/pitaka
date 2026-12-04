import { router } from 'expo-router';
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

import { AddWalletCard, WalletCard } from './wallet-card';
import { availableCreditCentavos, type WalletWithBalance } from './wallet-repo';

const GAP = spacing.md;

/** Horizontal, snapping row of wallet cards with the next card peeking in, then "Add wallet". */
export function WalletCarousel({
  wallets,
  hidden,
}: {
  wallets: readonly WalletWithBalance[];
  hidden: boolean;
}) {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.min(280, Math.round(screenWidth * 0.72));
  const [index, setIndex] = useState(0);
  const pageCount = wallets.length + 1;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.round(e.nativeEvent.contentOffset.x / (cardWidth + GAP));
    setIndex(Math.max(0, Math.min(pageCount - 1, next)));
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + GAP}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={styles.row}
      >
        {wallets.map((w) => (
          <WalletCard
            key={w.id}
            name={w.name}
            type={w.type}
            icon={w.icon}
            color={w.color}
            presetId={w.presetId}
            cardNetwork={w.cardNetwork}
            last4={w.last4}
            balanceCentavos={w.balanceCentavos}
            availableCentavos={availableCreditCentavos(w)}
            hidden={hidden}
            width={cardWidth}
            onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: w.id } })}
          />
        ))}
        <AddWalletCard width={cardWidth} onPress={() => router.push('/wallets/new')} />
      </ScrollView>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
        {Array.from({ length: pageCount }, (_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              i === index
                ? { width: 16, backgroundColor: colors.accent }
                : { backgroundColor: colors.border },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, marginHorizontal: -spacing.lg },
  row: { paddingHorizontal: spacing.lg, gap: GAP },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
