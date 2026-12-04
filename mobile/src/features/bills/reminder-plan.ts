import type { Bill } from '@/db/schema';
import { addMonths, monthOf, type MonthRef } from '@/lib/dates';
import { formatPeso } from '@/lib/money';

import { isPaidFor } from './bill-repo';
import { dueDateFor, reminderDateFor } from './due-dates';

export type ReminderKind = 'advance' | 'due_day';

export type Reminder = {
  id: string;
  billId: string;
  fireAt: number;
  title: string;
  body: string;
  kind: ReminderKind;
};

export type ReminderOptions = {
  /** How many months to look ahead, starting with the current one. Default 2. */
  months?: number;
  /** Maximum reminders returned (iOS allows 64 pending notifications). Default 60. */
  limit?: number;
};

const DEFAULT_MONTHS = 2;
const DEFAULT_LIMIT = 60;
const FIRE_HOUR = 9;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Padded yyyy-mm, matching the format stored in `bills.lastPaidMonth`. */
function monthId({ year, month }: MonthRef): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

function atNine(localMidnight: number): number {
  return new Date(localMidnight).setHours(FIRE_HOUR, 0, 0, 0);
}

function dateLabel(localMidnight: number): string {
  const d = new Date(localMidnight);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function lookupWallet(
  walletNames: Record<string, string> | Map<string, string> | undefined,
  walletId: string,
): string | undefined {
  if (!walletNames) {
    return undefined;
  }
  return walletNames instanceof Map ? walletNames.get(walletId) : walletNames[walletId];
}

/**
 * Which phone reminders to schedule. Pure: the caller passes `now` and does the scheduling.
 * Ids use the bill's month (not the fire month) so a reminder that lands in the previous
 * month keeps a stable id.
 */
export function planBillReminders(
  bills: Bill[],
  now: number,
  options: ReminderOptions = {},
  walletNames?: Record<string, string> | Map<string, string>,
): Reminder[] {
  const months = options.months ?? DEFAULT_MONTHS;
  const limit = options.limit ?? DEFAULT_LIMIT;
  const start = monthOf(now);
  const out: Reminder[] = [];

  for (const bill of bills) {
    if (!bill.active || bill.deletedAt != null) {
      continue;
    }
    const wallet = lookupWallet(walletNames, bill.walletId);
    for (let i = 0; i < months; i++) {
      const month = addMonths(start, i);
      if (isPaidFor(bill, month)) {
        continue;
      }
      const dueMidnight = dueDateFor(bill.dueDay, month);
      const amountLine = `${formatPeso(bill.amountCentavos)}${wallet ? ` from ${wallet}` : ''} on ${dateLabel(dueMidnight)}`;
      const key = monthId(month);
      const candidates: Reminder[] = [];

      if (bill.remindDaysBefore > 0) {
        const n = bill.remindDaysBefore;
        candidates.push({
          id: `bill:${bill.id}:${key}:advance`,
          billId: bill.id,
          fireAt: atNine(reminderDateFor(bill.dueDay, n, month)),
          title: `${bill.name} is due in ${n} ${n === 1 ? 'day' : 'days'}`,
          body: amountLine,
          kind: 'advance',
        });
      }
      // With 0 days of notice the single reminder is the due-day one (the spec doesn't name its kind).
      candidates.push({
        id: `bill:${bill.id}:${key}:due_day`,
        billId: bill.id,
        fireAt: atNine(dueMidnight),
        title: `${bill.name} is due today`,
        body: amountLine,
        kind: 'due_day',
      });

      for (const r of candidates) {
        if (r.fireAt > now) {
          out.push(r);
        }
      }
    }
  }

  out.sort((a, b) => a.fireAt - b.fireAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return out.slice(0, limit);
}
