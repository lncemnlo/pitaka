import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/toast';
import { DatabaseProvider } from '@/db/database-provider';
import { AppLockGate } from '@/features/app-lock/app-lock-gate';
import { BackgroundSync } from '@/features/sync/background-sync';
import { BillReminderSync } from '@/features/bills/bill-reminder-sync';
import { ThemeProvider, useTheme } from '@/theme/theme-context';
import { fonts } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { mode, colors } = useTheme();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.bg },
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17 },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        {/* The title names the back button on pushed screens ("Pitaka, back", not "(tabs)"). */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Pitaka' }} />
        <Stack.Screen name="add" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="wallets/index" options={{ title: 'Wallets' }} />
        <Stack.Screen name="wallets/new" options={{ title: 'New wallet' }} />
        <Stack.Screen name="wallets/[id]" options={{ title: 'Edit wallet' }} />
        <Stack.Screen name="categories/index" options={{ title: 'Categories' }} />
        <Stack.Screen name="categories/new" options={{ title: 'New category' }} />
        <Stack.Screen name="categories/[id]" options={{ title: 'Edit category' }} />
        <Stack.Screen name="budget/[categoryId]" options={{ title: 'Budget' }} />
        <Stack.Screen name="summary" options={{ title: 'Monthly summary' }} />
        <Stack.Screen name="demo-mode" options={{ title: 'Demo mode' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <DatabaseProvider>
          <ToastProvider>
            <BillReminderSync />
            <BackgroundSync />
            <AppLockGate>
              <RootStack />
            </AppLockGate>
          </ToastProvider>
        </DatabaseProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
