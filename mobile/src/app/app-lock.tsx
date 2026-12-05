import * as LocalAuthentication from 'expo-local-authentication';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { getAppLockEnabled, setAppLockEnabled } from '@/features/app-lock/app-lock-setting';
import { useTheme } from '@/theme/theme-context';
import { minTouchTarget, spacing } from '@/theme/tokens';

const NEEDS_SCREEN_LOCK =
  'To use app lock, your phone needs a screen lock, fingerprint or face set up. Set one up in your phone settings, then try again.';
const EXPLANATION =
  'Ask for your fingerprint, face or phone PIN when you open Pitaka and after you have been away for 1 minute.';
const WEB_NOTE = 'App lock works on the phone app only.';
const NOT_CONFIRMED = 'We could not confirm it is you, so the setting was not changed.';

export default function AppLockScreen() {
  const { colors } = useTheme();
  const isWeb = Platform.OS === 'web';
  const [enabled, setEnabled] = useState(() => !isWeb && getAppLockEnabled());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const change = async (next: boolean) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (next) {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = hasHardware && (await LocalAuthentication.isEnrolledAsync());
        if (!hasHardware || !isEnrolled) {
          setMessage(NEEDS_SCREEN_LOCK);
          return;
        }
      }
      // Turning the lock on or off both need a successful unlock first.
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: next ? 'Turn on app lock' : 'Turn off app lock',
        disableDeviceFallback: false,
      });
      if (!result.success) {
        setMessage(NOT_CONFIRMED);
        return;
      }
      setAppLockEnabled(next);
      setEnabled(next);
    } catch {
      setMessage(NOT_CONFIRMED);
    } finally {
      setBusy(false);
    }
  };

  const note = isWeb ? WEB_NOTE : message;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'App lock' }} />
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="bodyStrong">Require unlock</AppText>
          <AppText variant="caption" tone="textSecondary">
            {EXPLANATION}
          </AppText>
        </View>
        <Switch
          accessibilityLabel="Require unlock"
          value={enabled}
          disabled={isWeb || busy}
          onValueChange={(value) => void change(value)}
          trackColor={{ true: colors.accent, false: colors.border }}
        />
      </View>
      {note ? (
        <AppText tone={isWeb ? 'textSecondary' : 'danger'} accessibilityRole="alert">
          {note}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
  },
  text: { flex: 1, gap: spacing.xs },
});
