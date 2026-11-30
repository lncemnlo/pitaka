import { Screen } from '@/components/screen';
import { getDb } from '@/db/client';
import { WalletForm } from '@/features/wallets/wallet-form';
import { createWallet } from '@/features/wallets/wallet-repo';
import { goBackOr } from '@/lib/navigation';

export default function NewWalletScreen() {
  return (
    <Screen>
      <WalletForm
        submitLabel="Add wallet"
        onSubmit={(input) => {
          createWallet(getDb(), input);
          goBackOr('/wallets');
        }}
      />
    </Screen>
  );
}
