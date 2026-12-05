import Ionicons from '@expo/vector-icons/Ionicons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useTheme } from '@/theme/theme-context';
import { spacing } from '@/theme/tokens';

import { getAppLockEnabled } from './app-lock-setting';
import { shouldLockOnResume, shouldStartLocked } from './lock-timer';

/** The lock only exists on the phone app. */
const supported = () => Platform.OS !== 'web';
const startLocked = () => supported() && shouldStartLocked(getAppLockEnabled());

/**
 * While the lock is on and the app is locked, shows a lock view instead of the children, so
 * amounts never flash. Prompts once on launch and once on each resume that should lock.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [locked, setLocked] = useState(startLocked);
  const backgroundedAt = useRef<number | null>(null);
  const authenticating = useRef(false);

  const unlock = useCallback(async () => {
    if (authenticating.current) {
      return;
    }
    authenticating.current = true;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Pitaka',
        disableDeviceFallback: false,
      });
      if (result.success) {
        setLocked(false);
      }
    } catch {
      // Stay locked; the Unlock button tries again.
    } finally {
      authenticating.current = false;
    }
  }, []);

  // Prompt once on launch.
  useEffect(() => {
    if (locked) {
      // Opening the system prompt is an external side effect; state only changes after it resolves.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void unlock();
    }
    // Only on mount: later prompts come from resume or the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!supported()) {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      // The system prompt can itself move the app between states; ignore that.
      if (authenticating.current) {
        return;
      }
      if (state === 'background') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active') {
        // Read the setting fresh: it can change on the /app-lock screen while we are mounted.
        const lock = shouldLockOnResume(getAppLockEnabled(), backgroundedAt.current, Date.now());
        backgroundedAt.current = null;
        if (lock) {
          setLocked(true);
          void unlock();
        }
      }
    });
    return () => subscription.remove();
  }, [unlock]);

  if (!locked) {
    return <>{children}</>;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <Ionicons name="lock-closed" size={48} color={colors.textSecondary} accessible={false} />
      <AppText variant="title" accessibilityRole="header">
        Pitaka
      </AppText>
      <AppText tone="textSecondary" style={styles.center}>
        Locked. Unlock to see your money.
      </AppText>
      <View style={styles.button}>
        <Button
          label="Unlock"
          icon="finger-print"
          variant="primary"
          onPress={() => void unlock()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: spacing.md },
});
