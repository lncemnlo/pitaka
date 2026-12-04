import { fireEvent, render, screen } from '@testing-library/react-native';

import { ValidationError } from '@/lib/errors';
import { ThemeProvider } from '@/theme/theme-context';

import { BillForm } from '../bill-form';
import type { BillInput } from '../bill-repo';

const WALLETS = [{ id: 'w1', name: 'Cash', icon: 'cash-outline' }];
const CATEGORIES = [{ id: 'c1', name: 'Bills', icon: 'receipt-outline' }];

async function renderForm(onSubmit: (input: BillInput) => void) {
  await render(
    <ThemeProvider>
      <BillForm
        submitLabel="Add bill"
        wallets={WALLETS}
        categories={CATEGORIES}
        onSubmit={onSubmit}
      />
    </ThemeProvider>,
  );
}

describe('BillForm', () => {
  it("shows the repo's field errors under each field", async () => {
    await renderForm(() => {
      throw new ValidationError('Check the highlighted fields', {
        name: 'Enter a bill name',
        amountCentavos: 'Enter an amount',
        walletId: 'Choose a wallet',
        categoryId: 'Choose a category',
      });
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    expect(screen.getByText('Enter a bill name')).toBeTruthy();
    expect(screen.getByText('Enter an amount')).toBeTruthy();
    // The picker placeholder uses the same words, so the message appears twice.
    expect(screen.getAllByText('Choose a wallet').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Choose a category').length).toBeGreaterThanOrEqual(2);
  });

  it('clears an error when that field is edited', async () => {
    await renderForm(() => {
      throw new ValidationError('Enter a bill name', { name: 'Enter a bill name' });
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    expect(screen.getByText('Enter a bill name')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Rent');
    expect(screen.queryByText('Enter a bill name')).toBeNull();
  });

  it('shows a message that has no field as a form error', async () => {
    await renderForm(() => {
      throw new ValidationError('Something else is wrong');
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    expect(screen.getByText('Something else is wrong')).toBeTruthy();
  });

  it('flags an amount that is not a number without calling onSubmit', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);
    await fireEvent.changeText(screen.getByLabelText('Amount'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    expect(screen.getByText('Enter an amount like 1,500 or 1500.50')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the typed values as centavos with the default due day and reminder', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Rent');
    await fireEvent.changeText(screen.getByLabelText('Amount'), '2,500.50');
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Rent',
      amountCentavos: 250050,
      walletId: '',
      categoryId: '',
      dueDay: 1,
      remindDaysBefore: 1,
    });
  });

  it('explains short months under the due day', async () => {
    await renderForm(() => {});
    expect(screen.getByText('Short months use the last day')).toBeTruthy();
  });
});
