import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useToast } from '@/components/toast';
import { getDb } from '@/db/client';
import { useDbKind } from '@/db/database-provider';
import { useTheme } from '@/theme/theme-context';
import { radius, spacing } from '@/theme/tokens';

import {
  askReminderPermission,
  getReminderPermission,
  syncBillReminders,
  type ReminderPermission,
} from './reminder-scheduler';

/**
 * Asks for notification permission only when the user taps the button, never on its own.
 * Hidden once reminders are allowed, and on web (no phone notifications there).
 */
export function ReminderPermissionCard() {
  const { colors } = useTheme();
  const toast = useToast();
  const kind = useDbKind();
  const [permission, setPermission] = useState<ReminderPermission | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    getReminderPermission().then(setPermission, () => setPermission(null));
  }, []);

  useEffect(() => {
    refresh();
    // Coming back from the phone's settings may have changed it.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  if (permission !== 'can_ask' && permission !== 'blocked') {
    return null;
  }

  const turnOn = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const result = await askReminderPermission();
      setPermission(result);
      if (result === 'granted') {
        await syncBillReminders(getDb(), kind);
        toast({ message: 'Bill reminders are on' });
      }
    } catch {
      toast({ message: 'Could not turn on reminders. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const blocked = permission === 'blocked';

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.title}>
        <Ionicons
          name="notifications-outline"
          size={20}
          color={colors.textSecondary}
          accessible={false}
        />
        <AppText variant="bodyStrong" accessibilityRole="header">
          Bill reminders
        </AppText>
      </View>
      <AppText tone="textSecondary">
        {blocked
          ? "Notifications are off for Pitaka in your phone's settings. Turn them on there to get bill reminders."
          : 'Get a reminder at 9 AM on the days you chose before each bill is due, and on the due day.'}
      </AppText>
      {blocked ? (
        <Button
          label="Open phone settings"
          icon="settings-outline"
          onPress={() => void Linking.openSettings()}
        />
      ) : (
        <Button
          label="Turn on reminders"
          icon="notifications-outline"
          variant="primary"
          onPress={() => void turnOn()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.md, gap: spacing.sm },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
