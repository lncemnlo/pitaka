import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';

import { ApiError, OfflineError } from './api';
import { createAccount, signIn } from './session';

type Mode = 'sign-in' | 'create';

/** Sign in, or make an account. The account state changes when it works, so there's no callback. */
export function SignInForm() {
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const creating = mode === 'create';

  async function submit() {
    if (busy) {
      return;
    }
    const missing: Record<string, string> = {};
    if (!email.trim()) {
      missing.email = 'Enter your email';
    }
    if (!password) {
      missing.password = 'Enter your password';
    }
    setFieldErrors(missing);
    setError(null);
    if (Object.keys(missing).length > 0) {
      return;
    }
    setBusy(true);
    try {
      await (creating ? createAccount : signIn)(email.trim(), password);
    } catch (e) {
      const fields = e instanceof ApiError ? e.fieldErrors : {};
      setFieldErrors(fields);
      if (!fields.email && !fields.password) {
        const known = e instanceof ApiError || e instanceof OfflineError;
        setError(known ? e.message : 'Something went wrong. Try again.');
      }
      setBusy(false);
    }
  }

  const label = creating ? 'Create account' : 'Sign in';
  return (
    <>
      <SegmentedControl
        accessibilityLabel="Sign in or create an account"
        options={[
          { value: 'sign-in', label: 'Sign in' },
          { value: 'create', label: 'Create account' },
        ]}
        value={mode}
        onChange={(next: Mode) => {
          setMode(next);
          setFieldErrors({});
          setError(null);
        }}
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        maxLength={254}
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        hint={creating ? 'At least 10 characters. Keep it safe: it can’t be reset yet.' : undefined}
        secureTextEntry
        autoCapitalize="none"
        autoComplete={creating ? 'new-password' : 'current-password'}
        maxLength={128}
      />
      {error ? (
        <AppText tone="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <Button variant="primary" label={busy ? 'One moment…' : label} onPress={submit} />
    </>
  );
}
