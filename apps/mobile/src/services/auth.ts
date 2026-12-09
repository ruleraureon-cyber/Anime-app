/**
 * Authentication.
 * - Cloud mode (Supabase configured): email + password via Supabase Auth.
 * - Device mode (no backend configured): an on-device account. The password is stored only as a
 *   salted SHA-256 hash in the OS secure store. Data never leaves the device in this mode.
 */
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export interface Session { userId: string; email: string; mode: 'cloud' | 'device' | 'guest' }

/**
 * Guest session: lets people use AURA straight away with no sign-up. Data stays on this device
 * and is carried over when they create an account (see adoptGuestData).
 */
export const guestSession = (deviceId: string): Session => ({ userId: `guest-${deviceId}`, email: '', mode: 'guest' });
export const isGuest = (s: Session | null | undefined) => s?.mode === 'guest';

const LOCAL_ACCOUNTS = 'aura.device-accounts';

// SecureStore is unavailable on web; fall back to AsyncStorage there (web is a dev/preview target only).
const secure = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};

type DeviceAccount = { userId: string; email: string; salt: string; hash: string };

async function readAccounts(): Promise<DeviceAccount[]> {
  try { return JSON.parse((await secure.get(LOCAL_ACCOUNTS)) ?? '[]'); } catch { return []; }
}
const hashPw = (salt: string, pw: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pw}`);

export function validateCredentials(email: string, password: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
  if (password.length < 8) return 'Your password needs at least 8 characters.';
  return null;
}

export async function signUp(email: string, password: string): Promise<Session> {
  const e = email.trim().toLowerCase();
  const err = validateCredentials(e, password);
  if (err) throw new Error(err);
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.auth.signUp({ email: e, password });
    if (error) throw new Error(error.message);
    if (!data.session || !data.user) throw new Error('Check your inbox to confirm your email, then sign in.');
    return { userId: data.user.id, email: e, mode: 'cloud' };
  }
  const accounts = await readAccounts();
  if (accounts.some((a) => a.email === e)) throw new Error('An account with this email already exists on this device. Sign in instead.');
  const salt = Crypto.randomUUID();
  const acct = { userId: Crypto.randomUUID(), email: e, salt, hash: await hashPw(salt, password) };
  await secure.set(LOCAL_ACCOUNTS, JSON.stringify([...accounts, acct]));
  return { userId: acct.userId, email: e, mode: 'device' };
}

export async function signIn(email: string, password: string): Promise<Session> {
  const e = email.trim().toLowerCase();
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.auth.signInWithPassword({ email: e, password });
    if (error || !data.user) throw new Error(error?.message ?? 'Sign in failed.');
    return { userId: data.user.id, email: e, mode: 'cloud' };
  }
  const acct = (await readAccounts()).find((a) => a.email === e);
  if (!acct || (await hashPw(acct.salt, password)) !== acct.hash) throw new Error('Email or password is incorrect.');
  return { userId: acct.userId, email: e, mode: 'device' };
}

export async function signOut(session: Session | null) {
  if (session?.mode === 'cloud') await supabase()?.auth.signOut();
}

export async function sendPasswordReset(email: string) {
  const sb = supabase();
  if (!sb) throw new Error('Password reset needs cloud accounts, which are not enabled in this build. Device accounts cannot be recovered.');
  const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase());
  if (error) throw new Error(error.message);
}

/** Removes the device account credentials (used by account deletion). */
export async function deleteDeviceAccount(userId: string) {
  const accounts = await readAccounts();
  await secure.set(LOCAL_ACCOUNTS, JSON.stringify(accounts.filter((a) => a.userId !== userId)));
}
