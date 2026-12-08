import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { notify } from '@/components/confirm';
import { Button, Card, Field, Header, Screen, Txt } from '@/components/ui';
import { cloudEnabled } from '@/services/config';
import { sendPasswordReset, signIn, signUp, validateCredentials } from '@/services/auth';
import { useSession } from '@/state/session';
import { space } from '@/theme/theme';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setSession = useSession((s) => s.setSession);
  const up = mode === 'sign-up';

  const submit = async () => {
    setError(null);
    const v = up ? validateCredentials(email, password) : null;
    if (v) return setError(v);
    setBusy(true);
    try {
      const session = up ? await signUp(email, password) : await signIn(email, password);
      setSession(session);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title={up ? 'Create your account' : 'Welcome back'} />} bottomInset={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Txt color="muted" style={{ marginBottom: space(6) }}>{up ? 'Your transformation starts here. It takes about two minutes.' : 'Sign in to continue your transformation.'}</Txt>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={up ? 'new-password' : 'current-password'} textContentType={up ? 'newPassword' : 'password'} placeholder={up ? 'At least 8 characters' : 'Your password'} onSubmitEditing={submit} />
        {error ? <Txt color="danger" style={{ marginBottom: space(3) }}>{error}</Txt> : null}
        <Button label={up ? 'Create account' : 'Sign in'} onPress={submit} loading={busy} style={{ marginTop: space(2) }} />
        {!up ? (
          <Pressable accessibilityRole="button" style={{ padding: space(4) }} onPress={async () => {
            try { await sendPasswordReset(email); notify('Check your email', 'We sent a password reset link if that account exists.'); } catch (e) { notify('Password reset', (e as Error).message); }
          }}>
            <Txt center color="primary">Forgot password?</Txt>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" style={{ padding: space(3) }} onPress={() => router.replace(up ? '/sign-in' : '/sign-up')}>
          <Txt center color="muted">{up ? 'Already have an account? Sign in' : "New to AURA? Create an account"}</Txt>
        </Pressable>
        <Card style={{ marginTop: space(6) }}>
          <Txt v="small" color="muted">
            {cloudEnabled()
              ? 'Your account is secured with encrypted connections. Your data is private to you and can be exported or deleted at any time.'
              : 'Cloud accounts are not enabled in this build, so your account and data are stored securely on this device only.'}
          </Txt>
        </Card>
        {up ? <Txt v="small" color="faint" center style={{ marginTop: space(4) }}>By continuing you agree to AURA's Terms and Privacy Policy. AURA is for ages 13+.</Txt> : null}
        <View style={{ height: space(10) }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}
