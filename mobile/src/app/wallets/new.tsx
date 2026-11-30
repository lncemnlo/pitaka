import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import { WalletForm } from '@/features/wallets/wallet-form';
import { createWallet } from '@/features/wallets/wallet-repo';

export default function NewWalletScreen() {
  return (
    <Screen>
      <WalletForm
        submitLabel="Add wallet"
        onSubmit={(input) => {
          createWallet(getDb(), input);
          router.back();
        }}
      />
    </Screen>
  );
}
