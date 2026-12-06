import type { Bill } from '@/db/schema';
import { monthOf } from '@/lib/dates';

import { isPaidFor } from './bill-repo';
import { billStatus, daysUntilDue, type BillStatus } from './due-dates';

export type BillNeedingAttention = {
  bill: Bill;
  status: Extract<BillStatus, 'overdue' | 'due_today' | 'due_soon'>;
  /** From daysUntilDue: negative when overdue, 0 on the day. */
  days: number;
};

const NEEDS_ATTENTION = new Set<BillStatus>(['overdue', 'due_today', 'due_soon']);

/**
 * This month's unpaid bills that are overdue, due today or inside their notice period,
 * most urgent first. Bills that are turned off or deleted are left out.
 */
export function billsNeedingAttention(bills: Bill[], now: number): BillNeedingAttention[] {
  const month = monthOf(now);
  const out: BillNeedingAttention[] = [];
  for (const bill of bills) {
    if (!bill.active || bill.deletedAt != null) {
      continue;
    }
    const status = billStatus({
      dueDay: bill.dueDay,
      noticeDays: bill.remindDaysBefore,
      month,
      paid: isPaidFor(bill, month),
      now,
    });
    if (NEEDS_ATTENTION.has(status)) {
      out.push({
        bill,
        status: status as BillNeedingAttention['status'],
        days: daysUntilDue(bill.dueDay, month, now),
      });
    }
  }
  return out.sort((a, b) => a.days - b.days || a.bill.name.localeCompare(b.bill.name));
}
