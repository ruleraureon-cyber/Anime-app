import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { notify } from '@/components/confirm';
import { Button, Card, Field, Header, Screen, Txt } from '@/components/ui';
import { cloudEnabled } from '@/services/config';
import { ACCOUNT_BENEFITS, GATE_COPY, type GateReason } from '@/core/nudges';
import { sendPasswordReset, signIn, signUp, validateCredentials } from '@/services/auth';
import { adoptGuestData, useData } from '@/state/data';
import { useSession } from '@/state/session';
import { space, useTheme } from '@/theme/theme';

/** Opens account creation from anywhere in the app, explaining why we're asking. */
export const askForAccount = (reason: GateReason = 'progress') => router.push({ pathname: '/sign-up', params: { reason } });

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useTheme();
  const setSession = useSession((s) => s.setSession);
  const current = useSession((s) => s.session);
  const guest = current?.mode === 'guest';
  const done = useData((s) => s.onboarded);
  const { reason } = useLocalSearchParams<{ reason?: GateReason }>();
  const gate = guest ? GATE_COPY[reason && reason in GATE_COPY ? reason : 'progress'] : null;
  const up = mode === 'sign-up';
  const close = () => (router.canGoBack() ? router.back() : router.replace(done ? '/home' : '/onboarding'));

  const submit = async () => {
    setError(null);
    const v = up ? validateCredentials(email, password) : null;
    if (v) return setError(v);
    setBusy(true);
    try {
      const session = up ? await signUp(email, password) : await signIn(email, password);
      // Bring everything the person did as a guest into their new account.
      if (guest && current) await adoptGuestData(current.userId, session.userId);
      setSession(session);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title={gate && up ? gate.title : up ? 'Create your account' : 'Welcome back'} onBack={guest ? close : undefined} />} bottomInset={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Txt color="muted" style={{ marginBottom: space(gate && up ? 4 : 6) }}>
          {gate && up ? gate.body : up ? 'Your transformation starts here. It takes about two minutes.' : guest ? 'Sign in and we\'ll bring what you did as a guest with you.' : 'Sign in to continue your transformation.'}
        </Txt>
        {gate && up ? (
          <Card style={{ marginBottom: space(5), gap: space(3) }}>
            <Txt v="tiny" color="gold">FREE ACCOUNT INCLUDES</Txt>
            {ACCOUNT_BENEFITS.map((b) => (
              <View key={b.title} style={{ flexDirection: 'row', gap: space(3) }}>
                <Ionicons name={b.icon} size={18} color={t.primary} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}><Txt v="h3">{b.title}</Txt><Txt v="small" color="muted">{b.detail}</Txt></View>
              </View>
            ))}
          </Card>
        ) : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={up ? 'new-password' : 'current-password'} textContentType={up ? 'newPassword' : 'password'} placeholder={up ? 'At least 8 characters' : 'Your password'} onSubmitEditing={submit} />
        {error ? <Txt color="danger" style={{ marginBottom: space(3) }}>{error}</Txt> : null}
        <Button label={up ? (guest ? 'Create free account' : 'Create account') : 'Sign in'} onPress={submit} loading={busy} style={{ marginTop: space(2) }} />
        {guest ? (
          <Pressable accessibilityRole="button" style={{ padding: space(3) }} onPress={close}>
            <Txt center color="muted">Not now — keep exploring</Txt>
          </Pressable>
        ) : null}
        {!up ? (
          <Pressable accessibilityRole="button" style={{ padding: space(4) }} onPress={async () => {
            try { await sendPasswordReset(email); notify('Check your email', 'We sent a password reset link if that account exists.'); } catch (e) { notify('Password reset', (e as Error).message); }
          }}>
            <Txt center color="primary">Forgot password?</Txt>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" style={{ padding: space(3) }} onPress={() => router.replace({ pathname: up ? '/sign-in' : '/sign-up', params: reason ? { reason } : {} })}>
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
