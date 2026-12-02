import { addDays, startOfDay, type MonthRef } from '../../lib/dates';

export type BillStatus = 'paid' | 'upcoming' | 'due_soon' | 'due_today' | 'overdue';

function assertDueDay(dueDay: number): void {
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    throw new Error(`dueDay must be an integer from 1 to 31, got ${dueDay}`);
  }
}

function assertNoticeDays(noticeDays: number): void {
  if (!Number.isInteger(noticeDays) || noticeDays < 0 || noticeDays > 7) {
    throw new Error(`noticeDays must be an integer from 0 to 7, got ${noticeDays}`);
  }
}

/** Local midnight on the due day; a due day past the month's length uses the last day. */
export function dueDateFor(dueDay: number, { year, month }: MonthRef): number {
  assertDueDay(dueDay);
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(dueDay, lastDay)).getTime();
}

/** The due date minus `noticeDays` whole days (may fall in the previous month). */
export function reminderDateFor(dueDay: number, noticeDays: number, month: MonthRef): number {
  assertNoticeDays(noticeDays);
  return addDays(dueDateFor(dueDay, month), -noticeDays);
}

export function billStatus(args: {
  dueDay: number;
  noticeDays: number;
  month: MonthRef;
  paid: boolean;
  now: number;
}): BillStatus {
  const { dueDay, noticeDays, month, paid, now } = args;
  const due = dueDateFor(dueDay, month);
  const reminder = reminderDateFor(dueDay, noticeDays, month);
  if (paid) {
    return 'paid';
  }
  const today = startOfDay(now);
  if (today === due) {
    return 'due_today';
  }
  if (today > due) {
    return 'overdue';
  }
  return today >= reminder ? 'due_soon' : 'upcoming';
}

/** Whole calendar days from today to the due date: negative when overdue, 0 on the day. */
export function daysUntilDue(dueDay: number, month: MonthRef, now: number): number {
  const due = new Date(dueDateFor(dueDay, month));
  const today = new Date(now);
  // Compare as UTC calendar dates so daylight-saving shifts can't skew the count.
  const dueUtc = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}
