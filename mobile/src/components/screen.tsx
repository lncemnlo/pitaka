import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

type Props = {
  title?: string;
  children: ReactNode;
  /** Set false for screens that manage their own scrolling (lists). */
  scroll?: boolean;
};

export function Screen({ title, children, scroll = true }: Props) {
  const { colors } = useTheme();
  const body = (
    <>
      {title ? (
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
      ) : null}
      {children}
    </>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bg }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content}>{body}</ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>{body}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  title: { marginBottom: spacing.sm },
});
