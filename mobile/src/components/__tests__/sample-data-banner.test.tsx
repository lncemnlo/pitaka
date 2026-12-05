import { fireEvent, render, screen } from '@testing-library/react-native';

import { SampleDataBanner } from '@/components/sample-data-banner';
import { useDbKind } from '@/db/database-provider';
import { ThemeProvider } from '@/theme/theme-context';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));
jest.mock('@/db/database-provider', () => ({ useDbKind: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockedKind = jest.mocked(useDbKind);

async function renderBanner() {
  await render(
    <ThemeProvider>
      <SampleDataBanner />
    </ThemeProvider>,
  );
}

describe('SampleDataBanner', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders nothing when the real database is open', async () => {
    mockedKind.mockReturnValue('real');
    await renderBanner();
    expect(screen.queryByText('Sample data - demo mode is on')).toBeNull();
    expect(screen.queryByText('Turn off')).toBeNull();
  });

  it('shows the label and a Turn off link in demo mode', async () => {
    mockedKind.mockReturnValue('demo');
    await renderBanner();
    expect(screen.getByText('Sample data - demo mode is on')).toBeTruthy();
    expect(screen.getByLabelText('Sample data. Demo mode is on.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Turn off demo mode' })).toBeTruthy();
  });

  it('opens the demo mode screen from the link', async () => {
    mockedKind.mockReturnValue('demo');
    await renderBanner();
    await fireEvent.press(screen.getByRole('link', { name: 'Turn off demo mode' }));
    expect(mockPush).toHaveBeenCalledWith('/demo-mode');
  });
});
