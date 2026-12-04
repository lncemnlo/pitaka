import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Bill } from '@/db/schema';
import { ThemeProvider } from '@/theme/theme-context';

import { BillRow, billStatusLabel } from '../bill-row';

// Thursday 10 December 2026, 9:00 local time.
const NOW = new Date(2026, 11, 10, 9).getTime();
const DEC = { year: 2026, month: 11 };

function bill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: 'b1',
    name: 'Electricity',
    amountCentavos: 250000,
    walletId: 'w1',
    categoryId: 'c1',
    dueDay: 15,
    remindDaysBefore: 1,
    lastPaidMonth: null,
    active: true,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

type RowOptions = { paid?: boolean; hidden?: boolean; onMarkPaid?: () => void };

async function renderRow(b: Bill, { paid = false, hidden = false, onMarkPaid }: RowOptions = {}) {
  await render(
    <ThemeProvider>
      <BillRow
        bill={b}
        month={DEC}
        paid={paid}
        now={NOW}
        hidden={hidden}
        onPress={() => {}}
        onMarkPaid={onMarkPaid}
      />
    </ThemeProvider>,
  );
}

describe('billStatusLabel', () => {
  it('words every status', () => {
    expect(billStatusLabel('paid', 5)).toBe('Paid');
    expect(billStatusLabel('upcoming', 20)).toBe('Upcoming');
    expect(billStatusLabel('due_soon', 3)).toBe('Due in 3 days');
    expect(billStatusLabel('due_soon', 1)).toBe('Due in 1 day');
    expect(billStatusLabel('due_today', 0)).toBe('Due today');
    expect(billStatusLabel('overdue', -5)).toBe('Overdue');
  });
});

describe('BillRow', () => {
  it('shows Paid', async () => {
    await renderRow(bill({ lastPaidMonth: '2026-12' }), { paid: true });
    expect(screen.getByText('Paid')).toBeTruthy();
  });

  it('shows Due today', async () => {
    await renderRow(bill({ dueDay: 10 }));
    expect(screen.getByText('Due today')).toBeTruthy();
  });

  it('shows Overdue', async () => {
    await renderRow(bill({ dueDay: 5 }));
    expect(screen.getByText('Overdue')).toBeTruthy();
  });

  it('shows Due in 3 days inside the reminder window', async () => {
    await renderRow(bill({ dueDay: 13, remindDaysBefore: 3 }));
    expect(screen.getByText('Due in 3 days')).toBeTruthy();
  });

  it('shows Upcoming before the reminder window', async () => {
    await renderRow(bill({ dueDay: 25, remindDaysBefore: 1 }));
    expect(screen.getByText('Upcoming')).toBeTruthy();
  });

  it('shows the name, the due date and an accessible label', async () => {
    await renderRow(bill());
    expect(screen.getByText('Electricity')).toBeTruthy();
    expect(screen.getByText('Due Dec 15')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Electricity, ₱2,500.00, due dec 15, Upcoming' }),
    ).toBeTruthy();
  });

  it('uses the last day of a short month', async () => {
    await render(
      <ThemeProvider>
        <BillRow
          bill={bill({ dueDay: 31 })}
          month={{ year: 2026, month: 10 }}
          paid={false}
          now={NOW}
          hidden={false}
          onPress={() => {}}
        />
      </ThemeProvider>,
    );
    expect(screen.getByText('Due Nov 30')).toBeTruthy();
  });

  it('hides the amount, in the label too, when amounts are hidden', async () => {
    await renderRow(bill(), { hidden: true });
    expect(screen.queryByText(/2,500/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Electricity, due dec 15, Upcoming' })).toBeTruthy();
  });

  it('offers Mark as paid only while unpaid', async () => {
    const onMarkPaid = jest.fn();
    await renderRow(bill(), { onMarkPaid });
    await fireEvent.press(screen.getByRole('button', { name: 'Mark as paid' }));
    expect(onMarkPaid).toHaveBeenCalledTimes(1);
  });

  it('has no Mark as paid button once paid', async () => {
    await renderRow(bill({ lastPaidMonth: '2026-12' }), { paid: true, onMarkPaid: () => {} });
    expect(screen.queryByRole('button', { name: 'Mark as paid' })).toBeNull();
  });

  it('shows no status or button for a turned-off bill', async () => {
    await renderRow(bill({ active: false }), { onMarkPaid: () => {} });
    expect(screen.queryByText('Upcoming')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark as paid' })).toBeNull();
  });
});
