import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemeProvider } from '@/theme/theme-context';
import { minTouchTarget } from '@/theme/tokens';

/** DESIGN.md: touch targets are at least 48 dp. */
describe('touch targets', () => {
  it('a text field can be tapped anywhere inside its box', async () => {
    await render(
      <ThemeProvider>
        <TextField label="Name" value="" onChangeText={jest.fn()} prefix="₱" />
      </ThemeProvider>,
    );
    const style = StyleSheet.flatten(screen.getByLabelText('Name').props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(minTouchTarget);
  });

  it('a segment reaches 48 dp with the space around it', async () => {
    await render(
      <ThemeProvider>
        <SegmentedControl
          options={[
            { value: 'a', label: 'Expense' },
            { value: 'b', label: 'Income' },
          ]}
          value="a"
          onChange={jest.fn()}
          accessibilityLabel="Type"
        />
      </ThemeProvider>,
    );
    const segment = screen.getByRole('radio', { name: 'Income' });
    const { top, bottom } = segment.props.hitSlop;
    const height = Number(StyleSheet.flatten(segment.props.style).minHeight);
    expect(height + top + bottom).toBeGreaterThanOrEqual(minTouchTarget);
  });
});
