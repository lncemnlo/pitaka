import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Bill } from '@/db/schema';
import { ValidationError } from '@/lib/errors';
import { ThemeProvider } from '@/theme/theme-context';

import { PayBillSheet } from '../pay-bill-sheet';

const BILL: Bill = {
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
};
const WALLETS = [{ id: 'w1', name: 'Cash', icon: 'cash-outline' }];
const CATEGORIES = [{ id: 'c1', name: 'Bills', icon: 'receipt-outline' }];

async function renderSheet(onSave: jest.Mock, bill: Bill | null = BILL) {
  await render(
    <ThemeProvider>
      <PayBillSheet
        bill={bill}
        wallets={WALLETS}
        categories={CATEGORIES}
        onSave={onSave}
        onClose={() => {}}
      />
    </ThemeProvider>,
  );
}

describe('PayBillSheet', () => {
  it('is prefilled from the bill and saves those values when nothing is edited', async () => {
    const onSave = jest.fn();
    await renderSheet(onSave);
    expect(screen.getByLabelText('Amount paid').props.value).toBe('2500.00');
    expect(screen.getByLabelText('Note').props.value).toBe('Electricity');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      amountCentavos: 250000,
      walletId: 'w1',
      categoryId: 'c1',
      note: 'Electricity',
    });
  });

  it('saves the edited amount and note', async () => {
    const onSave = jest.fn();
    await renderSheet(onSave);
    await fireEvent.changeText(screen.getByLabelText('Amount paid'), '2,345.60');
    await fireEvent.changeText(screen.getByLabelText('Note'), 'November bill, paid late');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      amountCentavos: 234560,
      walletId: 'w1',
      categoryId: 'c1',
      note: 'November bill, paid late',
    });
  });

  it('shows a ValidationError from the save handler inside the sheet', async () => {
    const onSave = jest.fn(() => {
      throw new ValidationError('This bill is already paid for that month');
    });
    await renderSheet(onSave);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('This bill is already paid for that month')).toBeTruthy();
  });

  it('does not save an amount that is not a number', async () => {
    const onSave = jest.fn();
    await renderSheet(onSave);
    await fireEvent.changeText(screen.getByLabelText('Amount paid'), 'lots');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Enter an amount like 1,500 or 1500.50')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows nothing while no bill is being paid', async () => {
    await renderSheet(jest.fn(), null);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
