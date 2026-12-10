/**
 * Turns the reminder plan (reminder-plan.ts) into phone notifications. Only the app's own
 * `bill:` notifications are touched. Nothing runs on web: expo-notifications is Android/iOS only.
 * Delivery time is approximate (no exact-alarm permission); a 9:00 reminder may come a little late.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import type { DbKind } from '@/db/client';
import type { Db } from '@/db/types';
import { listWalletBalances } from '@/features/wallets/wallet-repo';

import { listBills } from './bill-repo';
import { planBillReminders, type Reminder } from './reminder-plan';

export const BILL_CHANNEL_ID = 'bills';
const BILL_ID_PREFIX = 'bill:';

/** 'can_ask': the system prompt can still be shown. 'blocked': only the phone's settings can turn it on. */
export type ReminderPermission = 'granted' | 'can_ask' | 'blocked' | 'unsupported';

export function remindersSupported(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

function toPermission(status: Notifications.NotificationPermissionsStatus): ReminderPermission {
  const iosStatus = status.ios?.status;
  if (
    status.granted ||
    iosStatus === IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === IosAuthorizationStatus.EPHEMERAL
  ) {
    return 'granted';
  }
  return status.canAskAgain ? 'can_ask' : 'blocked';
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  if (!remindersSupported()) {
    return 'unsupported';
  }
  return toPermission(await Notifications.getPermissionsAsync());
}

/** Android 13+ wants a channel before the permission prompt, so this creates it first. */
export async function askReminderPermission(): Promise<ReminderPermission> {
  if (!remindersSupported()) {
    return 'unsupported';
  }
  await ensureBillChannel();
  return toPermission(await Notifications.requestPermissionsAsync());
}

async function ensureBillChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(BILL_CHANNEL_ID, {
      name: 'Bill reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

/** Replace every scheduled bill reminder with `reminders`. Other notifications are left alone. */
export async function applyBillReminders(reminders: readonly Reminder[]): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notification of scheduled) {
    if (notification.identifier.startsWith(BILL_ID_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }
  }
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: {
        title: reminder.title,
        body: reminder.body,
        data: { billId: reminder.billId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
        channelId: BILL_CHANNEL_ID,
      },
    });
  }
}

/** Syncs run one after another so a cancel never interleaves with another sync's scheduling. */
let queue: Promise<void> = Promise.resolve();

/**
 * Bring the phone's bill reminders in line with the database. The plan is read now (the
 * database may be switched before the queued work runs). Demo mode clears them: sample bills
 * must not remind anyone. Without permission it does nothing.
 */
export function syncBillReminders(db: Db, kind: DbKind, now = Date.now()): Promise<void> {
  if (!remindersSupported()) {
    return Promise.resolve();
  }
  const planned =
    kind === 'demo'
      ? []
      : planBillReminders(
          listBills(db),
          now,
          {},
          new Map(listWalletBalances(db).map((w) => [w.id, w.name])),
        );
  const run = queue.then(async () => {
    if ((await getReminderPermission()) !== 'granted') {
      return;
    }
    await ensureBillChannel();
    await applyBillReminders(planned);
  });
  queue = run.catch(() => undefined);
  return run;
}
