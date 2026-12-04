import { useState } from 'react';

import { Button } from '@/components/button';
import { PickerSheet, type PickerOption } from '@/components/picker-sheet';
import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import { WalletForm, type FormPreset } from '@/features/wallets/wallet-form';
import { DEFAULT_ICON_FOR_TYPE } from '@/features/wallets/wallet-options';
import { BRAND_COLOR, searchPresets, WALLET_PRESETS } from '@/features/wallets/wallet-presets';
import { createWallet } from '@/features/wallets/wallet-repo';
import { goBackOr } from '@/lib/navigation';

const CUSTOM_ID = 'custom';

const CUSTOM_VALUES: FormPreset['values'] = {
  name: '',
  type: 'ewallet',
  color: 'midnight',
  icon: DEFAULT_ICON_FOR_TYPE.ewallet,
  presetId: null,
};

export default function NewWalletScreen() {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [preset, setPreset] = useState<FormPreset | null>(null);

  const options: PickerOption[] = searchPresets(query).map((p) => ({
    value: p.id,
    label: p.name,
    icon: p.icon,
    iconBackground: p.style.from,
    section: p.group,
  }));
  if (query.trim() === '') {
    options.unshift({ value: CUSTOM_ID, label: 'Custom wallet', icon: 'create-outline' });
  }

  function choose(id: string) {
    const picked = WALLET_PRESETS.find((p) => p.id === id);
    const values: FormPreset['values'] = picked
      ? {
          name: picked.name,
          type: picked.type,
          color: BRAND_COLOR,
          icon: picked.icon,
          presetId: picked.id,
        }
      : CUSTOM_VALUES;
    setPreset((current) => ({ nonce: (current?.nonce ?? 0) + 1, values }));
  }

  function close() {
    setPickerOpen(false);
    setQuery('');
  }

  return (
    <Screen>
      <Button
        label="Choose a bank or e-wallet"
        icon="search-outline"
        onPress={() => setPickerOpen(true)}
      />
      <WalletForm
        submitLabel="Add wallet"
        preset={preset}
        onSubmit={(input) => {
          createWallet(getDb(), input);
          goBackOr('/wallets');
        }}
      />
      <PickerSheet
        visible={pickerOpen}
        title="Choose a bank or e-wallet"
        options={options}
        onSelect={choose}
        onClose={close}
        search={{ value: query, onChange: setQuery, placeholder: 'Search, e.g. GCash or BPI' }}
        emptyText="No match. Pick Custom wallet to enter your own."
      />
    </Screen>
  );
}
