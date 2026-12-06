import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Bill } from '@/db/schema';
import { ThemeProvider } from '@/theme/theme-context';

import { BillsDueCard } from '../bills-due-card';
import { billsNeedingAttention } from '../upcoming';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));

// Thursday 10 December 2026, 9:00 local time.
const NOW = new Date(2026, 11, 10, 9).getTime();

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

describe('billsNeedingAttention', () => {
  it('lists overdue, due today and due soon bills, most urgent first', () => {
    const items = billsNeedingAttention(
      [
        bill({ id: 'soon', name: 'Internet', dueDay: 13, remindDaysBefore: 3 }),
        bill({ id: 'today', name: 'Rent', dueDay: 10 }),
        bill({ id: 'late', name: 'Water', dueDay: 5 }),
      ],
      NOW,
    );

    expect(items.map((i) => [i.bill.id, i.status, i.days])).toEqual([
      ['late', 'overdue', -5],
      ['today', 'due_today', 0],
      ['soon', 'due_soon', 3],
    ]);
  });

  it('leaves out paid, upcoming, turned-off and deleted bills', () => {
    const items = billsNeedingAttention(
      [
        bill({ id: 'paid', dueDay: 5, lastPaidMonth: '2026-12' }),
        bill({ id: 'later', dueDay: 20, remindDaysBefore: 3 }),
        bill({ id: 'off', dueDay: 5, active: false }),
        bill({ id: 'gone', dueDay: 5, deletedAt: 1 }),
      ],
      NOW,
    );

    expect(items).toEqual([]);
  });

  it('counts last month as paid only for last month', () => {
    const items = billsNeedingAttention([bill({ dueDay: 5, lastPaidMonth: '2026-11' })], NOW);
    expect(items.map((i) => i.status)).toEqual(['overdue']);
  });

  it('uses the last day of a short month for a due day of 31', () => {
    const feb28 = new Date(2027, 1, 28, 9).getTime();
    const items = billsNeedingAttention([bill({ dueDay: 31, remindDaysBefore: 0 })], feb28);
    expect(items.map((i) => i.status)).toEqual(['due_today']);
  });
});

async function renderCard(bills: Bill[], hidden = false) {
  await render(
    <ThemeProvider>
      <BillsDueCard items={billsNeedingAttention(bills, NOW)} hidden={hidden} />
    </ThemeProvider>,
  );
}

describe('BillsDueCard', () => {
  beforeEach(() => mockPush.mockClear());

  it('renders nothing when no bill needs attention', async () => {
    await renderCard([bill({ dueDay: 25 })]);
    expect(screen.queryByText('Bills due')).toBeNull();
  });

  it('shows each bill with its status in words and opens Bills', async () => {
    await renderCard([bill({ name: 'Rent', dueDay: 10 })]);

    expect(screen.getByText('Bills due')).toBeTruthy();
    expect(screen.getByText('Due today')).toBeTruthy();
    const row = screen.getByRole('button', { name: /^Rent/ });
    expect(row.props.accessibilityLabel).toBe('Rent, ₱2,500.00, Due today');

    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith('/bills');
  });

  it('keeps amounts out of the label when amounts are hidden', async () => {
    await renderCard([bill({ name: 'Rent', dueDay: 10 })], true);
    expect(screen.getByRole('button', { name: /^Rent/ }).props.accessibilityLabel).toBe(
      'Rent, Due today',
    );
  });

  it('lists three bills and links to the rest', async () => {
    await renderCard(
      ['A', 'B', 'C', 'D', 'E'].map((name, i) => bill({ id: name, name, dueDay: 1 + i })),
    );

    expect(screen.getAllByRole('button')).toHaveLength(3);
    await fireEvent.press(screen.getByText('2 more bills due'));
    expect(mockPush).toHaveBeenCalledWith('/bills');
  });
});
