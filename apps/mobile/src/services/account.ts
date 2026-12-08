import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { useData, wipeUserData, loadUserData } from '@/state/data';
import { useSession } from '@/state/session';
import { deleteDeviceAccount, signOut } from './auth';
import { requestAccountDeletion } from './ai';
import { deleteLocalPhoto } from './photos';
import { pushNow } from './sync';

export async function signOutUser() {
  const session = useSession.getState().session;
  if (session?.mode === 'cloud') { try { await pushNow(); } catch { /* best effort before leaving */ } }
  await signOut(session);
  useSession.getState().setSession(null);
  await loadUserData(null);
}

/**
 * Deletes the account and all personal data. Cloud accounts are deleted server-side first (auth user, rows, photos);
 * only then is local data removed, so a failed request never leaves the user half-deleted.
 */
export async function deleteAccount() {
  const session = useSession.getState().session;
  if (!session) return;
  if (session.mode === 'cloud') await requestAccountDeletion();
  useData.getState().photos.forEach((p) => deleteLocalPhoto(p.uri));
  if (Platform.OS !== 'web') { try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch { /* none scheduled */ } }
  await wipeUserData();
  if (session.mode === 'device') await deleteDeviceAccount(session.userId);
  if (session.mode === 'cloud') { try { await signOut(session); } catch { /* session already invalid */ } }
  useSession.getState().setSession(null);
}
