import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';

import { ApiError, OfflineError } from './api';
import { deleteAccount } from './session';

/** Asks for the password first, so a borrowed unlocked phone isn't enough. */
export function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function submit() {
    if (busy) {
      return;
    }
    if (!password) {
      setError('Enter your password');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await deleteAccount(password);
    } catch (e) {
      const known = e instanceof ApiError || e instanceof OfflineError;
      setError(known ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
      return;
    }
    onDeleted();
  }

  if (!open) {
    return <Button label="Delete account" variant="destructive" onPress={() => setOpen(true)} />;
  }
  return (
    <>
      <AppText variant="heading" accessibilityRole="header">
        Delete your account?
      </AppText>
      <AppText tone="textSecondary">
        This removes your account and everything stored on the Pitaka server, and signs out all your
        phones. It can’t be undone. The data on this phone stays.
      </AppText>
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={error}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        maxLength={128}
      />
      <Button
        label={busy ? 'Deleting…' : 'Delete account for good'}
        variant="destructive"
        onPress={submit}
      />
      <Button
        label="Keep my account"
        onPress={() => {
          if (!busy) {
            setOpen(false);
            setPassword('');
            setError(undefined);
          }
        }}
      />
    </>
  );
}
