import { Text, type TextStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { HIDDEN_AMOUNT, splitPeso } from '@/lib/money';
import { useTheme } from '@/theme/theme-context';
import type { TypographyVariant } from '@/theme/tokens';

type Props = {
  centavos: number;
  variant?: TypographyVariant;
  hidden?: boolean;
  /** Show centavos in a quieter colour so the pesos read first (DESIGN.md §3). */
  dimCentavos?: boolean;
  color?: string;
  style?: TextStyle;
};

export function MoneyText({
  centavos,
  variant = 'bodyStrong',
  hidden = false,
  dimCentavos = false,
  color,
  style,
}: Props) {
  const { colors } = useTheme();
  const textColor = color ?? colors.textPrimary;

  if (hidden) {
    return (
      <AppText
        variant={variant}
        numeric
        style={[{ color: textColor }, style]}
        accessibilityLabel="Amount hidden"
      >
        {HIDDEN_AMOUNT}
      </AppText>
    );
  }

  const parts = splitPeso(centavos);
  const sign = parts.sign === '-' ? '−' : '';
  const label = `${parts.sign === '-' ? 'minus ' : ''}${parts.pesos} pesos and ${parts.centavos} centavos`;
  return (
    <AppText
      variant={variant}
      numeric
      style={[{ color: textColor }, style]}
      accessibilityLabel={label}
    >
      {sign}₱{parts.pesos}
      <Text
        style={
          dimCentavos && !color
            ? { color: colors.textSecondary }
            : { opacity: dimCentavos ? 0.75 : 1 }
        }
      >
        .{parts.centavos}
      </Text>
    </AppText>
  );
}
