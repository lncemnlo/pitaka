import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipRow, IconPicker, SwatchPicker } from '@/components/choice-grid';
import { TextField } from '@/components/text-field';
import { CARD_NETWORKS, WALLET_TYPES, type WalletType } from '@/db/schema';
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
import { BRAND_COLOR, getPreset } from './wallet-presets';
import type { WalletInput } from './wallet-repo';

/** Fields a preset (or "Custom wallet") fills in. `nonce` makes picking the same one again re-apply. */
export type FormPreset = {
  nonce: number;
  values: Pick<WalletInput, 'name' | 'type' | 'color' | 'icon' | 'presetId'>;
};

type NetworkChoice = 'none' | (typeof CARD_NETWORKS)[number];

type Props = {
  /** Stored values: for a credit card the opening balance is negative (owed). */
  initial?: WalletInput;
  /** Fill name, type, colour and icon from a preset. Every field stays editable. */
  preset?: FormPreset | null;
  submitLabel: string;
  /** Save the wallet. Throw ValidationError/RuleError to show messages. */
  onSubmit: (input: WalletInput) => void;
};

const NETWORK_CHOICES: readonly { value: NetworkChoice; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'visa', label: 'Visa' },
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'jcb', label: 'JCB' },
  { value: 'amex', label: 'Amex' },
];

const EMPTY: WalletInput = {
  name: '',
  type: 'ewallet',
  color: 'midnight',
  icon: 'phone-portrait-outline',
  openingBalanceCentavos: 0,
  creditLimitCentavos: null,
};

/** The form shows a card's owed amount as positive; the repo stores it negative. */
function toStored(type: WalletType, amountCentavos: number): number {
  return type === 'credit' && amountCentavos !== 0 ? -amountCentavos : amountCentavos;
}

export function WalletForm({ initial = EMPTY, preset, submitLabel, onSubmit }: Props) {
  const { width } = useWindowDimensions();
  const [name, setName] = useState(initial.name);
  const [type, setType] = useState<WalletType>(initial.type);
  const [presetId, setPresetId] = useState(initial.presetId ?? null);
  // A 'brand' colour whose preset no longer exists is shown (and saved) as graphite.
  const [color, setColor] = useState<string>(
    initial.color === BRAND_COLOR && !getPreset(initial.presetId) ? 'graphite' : initial.color,
  );
  const [icon, setIcon] = useState<WalletIcon>(initial.icon);
  const [network, setNetwork] = useState<NetworkChoice>(initial.cardNetwork ?? 'none');
  const [last4, setLast4] = useState(initial.last4 ?? '');
  const [opening, setOpening] = useState(centavosToInput(Math.abs(initial.openingBalanceCentavos)));
  const [limit, setLimit] = useState(
    initial.creditLimitCentavos ? centavosToInput(initial.creditLimitCentavos) : '',
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  // Apply a newly picked preset during render (React's recommended alternative to an effect).
  const [appliedPreset, setAppliedPreset] = useState<FormPreset | null>(null);
  if (preset && preset !== appliedPreset) {
    setAppliedPreset(preset);
    setName(preset.values.name);
    setType(preset.values.type);
    setColor(preset.values.color);
    setIcon(preset.values.icon);
    setPresetId(preset.values.presetId ?? null);
    setErrors({});
  }

  const isCredit = type === 'credit';
  const isCard = isCredit || type === 'bank';
  const preview = getPreset(presetId);
  // What the person typed, as a positive amount.
  const typedCentavos = opening.trim() === '' ? 0 : parsePesoInput(opening);
  const storedCentavos = toStored(type, typedCentavos ?? 0);
  const limitCentavos = limit.trim() === '' ? null : parsePesoInput(limit);
  const previewLimit = isCredit ? limitCentavos : null;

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
    const problems: Record<string, string> = {};
    if (typedCentavos === null) {
      problems.openingBalanceCentavos = 'Enter an amount like 1,500 or 1500.50';
    }
    if (isCredit && limitCentavos === null && limit.trim() !== '') {
      problems.creditLimitCentavos = 'Enter an amount like 50,000';
    }
    if (isCard && last4 !== '' && !/^\d{4}$/.test(last4)) {
      problems.last4 = 'Enter exactly 4 digits';
    }
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }
    try {
      onSubmit({
        name,
        type,
        color: color as WalletInput['color'],
        icon,
        openingBalanceCentavos: storedCentavos,
        creditLimitCentavos: isCredit ? limitCentavos : null,
        presetId,
        cardNetwork: isCard && network !== 'none' ? network : null,
        last4: isCard && last4 !== '' ? last4 : null,
      });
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
          presetId={presetId}
          cardNetwork={isCard && network !== 'none' ? network : null}
          last4={isCard && /^\d{4}$/.test(last4) ? last4 : null}
          balanceCentavos={storedCentavos}
          availableCentavos={previewLimit === null ? null : previewLimit + storedCentavos}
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
        <ChipRow
          label="Wallet type"
          choices={WALLET_TYPES.map((t) => ({ value: t, label: WALLET_TYPE_LABELS[t] }))}
          value={type}
          onChange={changeType}
        />
      </View>

      <TextField
        label={isCredit ? 'Amount owed now' : 'Starting balance'}
        value={opening}
        onChangeText={(text) => {
          setOpening(text);
          clearError('openingBalanceCentavos');
        }}
        placeholder="0.00"
        prefix="₱"
        keyboardType="decimal-pad"
        hint={
          isCredit
            ? 'What you owe on this card today. Pay it by adding a transfer into the card.'
            : "What's in this wallet today. Transactions adjust it from here."
        }
        error={errors.openingBalanceCentavos}
      />

      {isCredit ? (
        <TextField
          label="Credit limit (optional)"
          value={limit}
          onChangeText={(text) => {
            setLimit(text);
            clearError('creditLimitCentavos');
          }}
          placeholder="0.00"
          prefix="₱"
          keyboardType="decimal-pad"
          hint="Used to show how much credit is still available."
          error={errors.creditLimitCentavos}
        />
      ) : null}

      {isCard ? (
        <>
          <TextField
            label="Last 4 digits (optional)"
            value={last4}
            onChangeText={(text) => {
              setLast4(text.replace(/\D/g, '').slice(0, 4));
              clearError('last4');
            }}
            placeholder="1234"
            keyboardType="number-pad"
            maxLength={4}
            hint="Only the last 4, to tell your cards apart. Never enter the full card number."
            error={errors.last4}
          />
          <View style={styles.field}>
            <AppText variant="caption" tone="textSecondary">
              Card network (optional)
            </AppText>
            <ChipRow
              label="Card network"
              choices={NETWORK_CHOICES}
              value={network}
              onChange={setNetwork}
            />
          </View>
        </>
      ) : null}

      <SwatchPicker
        label="Card colour"
        choices={[
          ...(preview
            ? [
                {
                  value: BRAND_COLOR,
                  color: preview.style.from,
                  gradientTo: preview.style.to,
                  label: 'Brand',
                },
              ]
            : []),
          ...WALLET_COLOR_KEYS.map((k) => ({
            value: k as string,
            color: walletCardColors[k],
            label: WALLET_COLOR_LABELS[k],
          })),
        ]}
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
