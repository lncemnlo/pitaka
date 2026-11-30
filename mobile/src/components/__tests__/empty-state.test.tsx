import { render, screen } from '@testing-library/react-native';

import { EmptyState } from '@/components/empty-state';
import { ThemeProvider } from '@/theme/theme-context';

describe('EmptyState', () => {
  it('shows its title and body', async () => {
    await render(
      <ThemeProvider>
        <EmptyState icon="wallet-outline" title="No wallets yet" body="Add one to start." />
      </ThemeProvider>,
    );

    expect(screen.getByText('No wallets yet')).toBeTruthy();
    expect(screen.getByText('Add one to start.')).toBeTruthy();
  });
});
