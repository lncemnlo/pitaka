import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { IconPicker, SwatchPicker } from '@/components/choice-grid';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { WALLET_TYPES, type WalletType } from '@/db/schema';
import { RuleError, ValidationError } from '@/lib/errors';
import { centavosToInput, parsePesoInput } from '@/lib/money';
import { spacing, walletCardColors } from '@/theme/tokens';

import { WalletCard } from './wallet-card';
import {
  DEFAULT_ICON_FOR_TYPE,
  WALLET_COLOR_KEYS,
  WALLET_COLOR_LABELS,
  WALLET_ICONS,
  WALLET_TYPE_LABELS,
  type WalletIcon,
} from './wallet-options';
import type { WalletInput } from './wallet-repo';

type Props = {
  initial?: WalletInput;
  submitLabel: string;
  /** Save the wallet. Throw ValidationError/RuleError to show messages. */
  onSubmit: (input: WalletInput) => void;
};

const EMPTY: WalletInput = {
  name: '',
  type: 'ewallet',
  color: 'midnight',
  icon: 'phone-portrait-outline',
  openingBalanceCentavos: 0,
};

export function WalletForm({ initial = EMPTY, submitLabel, onSubmit }: Props) {
  const { width } = useWindowDimensions();
  const [name, setName] = useState(initial.name);
  const [type, setType] = useState<WalletType>(initial.type);
  const [color, setColor] = useState(initial.color);
  const [icon, setIcon] = useState<WalletIcon>(initial.icon);
  const [opening, setOpening] = useState(centavosToInput(initial.openingBalanceCentavos));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const openingCentavos = opening.trim() === '' ? 0 : parsePesoInput(opening);

  /** An error disappears as soon as the user edits that field. */
  function clearError(field: string) {
    setErrors((current) => {
      if (!(field in current)) {
        return current;
      }
      const { [field]: _removed, ...rest } = current;
      return rest;
    });
  }

  function changeType(next: WalletType) {
    // Keep the icon in step with the type unless the user picked their own.
    if (icon === DEFAULT_ICON_FOR_TYPE[type]) {
      setIcon(DEFAULT_ICON_FOR_TYPE[next]);
    }
    setType(next);
  }

  function submit() {
    setErrors({});
    setFormError('');
    if (openingCentavos === null) {
      setErrors({ openingBalanceCentavos: 'Enter an amount like 1,500 or 1500.50' });
      return;
    }
    try {
      onSubmit({ name, type, color, icon, openingBalanceCentavos: openingCentavos });
    } catch (e) {
      if (e instanceof ValidationError) {
        setErrors(e.fieldErrors);
      } else if (e instanceof RuleError) {
        setFormError(e.message);
      } else {
        throw e;
      }
    }
  }

  return (
    <View style={styles.form}>
      <View style={styles.preview} accessibilityLabel="Card preview">
        <WalletCard
          name={name.trim() || 'Wallet name'}
          type={type}
          icon={icon}
          color={color}
          balanceCentavos={openingCentavos ?? 0}
          width={Math.min(300, width - spacing.lg * 2)}
        />
      </View>

      <TextField
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearError('name');
        }}
        placeholder="GCash"
        maxLength={40}
        error={errors.name}
      />

      <View style={styles.field}>
        <AppText variant="caption" tone="textSecondary">
          Type
        </AppText>
        <SegmentedControl
          accessibilityLabel="Wallet type"
          options={WALLET_TYPES.map((t) => ({ value: t, label: WALLET_TYPE_LABELS[t] }))}
          value={type}
          onChange={changeType}
        />
      </View>

      <TextField
        label="Starting balance"
        value={opening}
        onChangeText={(text) => {
          setOpening(text);
          clearError('openingBalanceCentavos');
        }}
        placeholder="0.00"
        prefix="₱"
        keyboardType="decimal-pad"
        hint="What's in this wallet today. Transactions adjust it from here."
        error={errors.openingBalanceCentavos}
      />

      <SwatchPicker
        label="Card colour"
        choices={WALLET_COLOR_KEYS.map((k) => ({
          value: k,
          color: walletCardColors[k],
          label: WALLET_COLOR_LABELS[k],
        }))}
        value={color}
        onChange={setColor}
      />

      <IconPicker
        label="Icon"
        choices={WALLET_ICONS.map((i) => ({
          value: i,
          icon: i,
          label: i.replace(/-outline$/, ''),
        }))}
        value={icon}
        onChange={setIcon}
      />

      {formError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
      <Button label={submitLabel} variant="primary" onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  field: { gap: spacing.xs },
  preview: { alignItems: 'center' },
});
