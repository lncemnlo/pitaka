import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';

import { SampleDataBanner } from '@/components/sample-data-banner';
import { useTheme } from '@/theme/theme-context';
import { fonts, minTouchTarget } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IconName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    // The tab bar passes our string tokens; narrow the wide ColorValue type for Ionicons.
    return (
      <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />
    );
  }
  return TabIcon;
}

function AddButton() {
  const { colors } = useTheme();
  return (
    <View style={styles.addSlot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add transaction"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [
          styles.addButton,
          { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Ionicons name="add" size={28} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <SampleDataBanner />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {
            backgroundColor: colors.bg,
            borderTopColor: colors.border,
            height: 68,
            paddingTop: 4,
            paddingBottom: 4,
          },
          tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Home', tabBarIcon: tabIcon('home-outline') }}
        />
        <Tabs.Screen
          name="transactions"
          options={{
            title: 'Transactions',
            tabBarLabel: 'Activity',
            tabBarIcon: tabIcon('list-outline'),
          }}
        />
        <Tabs.Screen name="new" options={{ title: 'Add', tabBarButton: () => <AddButton /> }} />
        <Tabs.Screen
          name="budgets"
          options={{ title: 'Budgets', tabBarIcon: tabIcon('pie-chart-outline') }}
        />
        <Tabs.Screen
          name="more"
          options={{ title: 'More', tabBarIcon: tabIcon('ellipsis-horizontal') }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  addSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  addButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
