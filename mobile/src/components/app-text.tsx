import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/theme-context';
import { typography, type ColorTokens, type TypographyVariant } from '@/theme/tokens';

type Props = TextProps & {
  variant?: TypographyVariant;
  /** Not `textMuted`: it's too faint to read (3:1) and is only for icons. */
  tone?: keyof Pick<ColorTokens, 'textPrimary' | 'textSecondary' | 'accent' | 'warning' | 'danger'>;
  /** Line up digits in columns. Use for every amount. */
  numeric?: boolean;
};

export function AppText({
  variant = 'body',
  tone = 'textPrimary',
  numeric = false,
  style,
  ...rest
}: Props) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        typography[variant],
        { color: colors[tone] },
        numeric && { fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}
