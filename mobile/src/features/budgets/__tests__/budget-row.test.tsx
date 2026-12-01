import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme/theme-context';

import { BudgetRow, budgetStatusText } from '../budget-row';

describe('budgetStatusText', () => {
  it('says what is left, or by how much it is over', () => {
    expect(budgetStatusText(81100)).toBe('₱811.00 left');
    expect(budgetStatusText(0)).toBe('₱0.00 left');
    expect(budgetStatusText(-2000)).toBe('Over by ₱20.00');
  });
});

describe('BudgetRow', () => {
  const item = {
    categoryId: 'c1',
    name: 'Food',
    icon: 'fast-food-outline',
    budgetCentavos: 10000,
    spentCentavos: 12000,
    leftCentavos: -2000,
    level: 'over' as const,
  };

  it('shows over budget in words, not only in colour', async () => {
    await render(
      <ThemeProvider>
        <BudgetRow item={item} hidden={false} onPress={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Over by ₱20.00')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Food: Over by ₱20.00/ })).toBeTruthy();
  });

  it('hides amounts when amounts are hidden', async () => {
    await render(
      <ThemeProvider>
        <BudgetRow item={item} hidden onPress={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Over by ₱20.00')).toBeNull();
    expect(screen.getByRole('button', { name: 'Food budget' })).toBeTruthy();
  });
});
