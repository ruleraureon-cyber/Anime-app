import { router } from 'expo-router';
import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { confirmAction, notify } from '@/components/confirm';
import { Button, Card, Header, Screen, SectionTitle, Txt } from '@/components/ui';
import { deleteAccount, signOutUser } from '@/services/account';
import { shareExport } from '@/services/exportData';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { askForAccount } from '@/components/AuthForm';
import { space, useTheme } from '@/theme/theme';

export default function PrivacyScreen() {
  const t = useTheme();
  const session = useSession((s) => s.session);
  const guest = session?.mode === 'guest';
  const consents = useData((s) => s.settings.consents);
  const chatCount = useData((s) => s.chat.length);
  const [busy, setBusy] = useState<string | null>(null);
  const setConsent = (k: 'photos' | 'aiPersonalisation' | 'cloudBackup', v: boolean) =>
    useData.getState().updateSettings({ consents: { ...consents, [k]: v, recordedAt: new Date().toISOString() } });
  const Toggle = ({ k, title, body, disabled }: { k: 'photos' | 'aiPersonalisation' | 'cloudBackup'; title: string; body: string; disabled?: boolean }) => (
    <Card style={{ flexDirection: 'row', gap: space(3), alignItems: 'center', marginTop: space(3), opacity: disabled ? 0.55 : 1 }}>
      <View style={{ flex: 1 }}><Txt v="h3">{title}</Txt><Txt v="small" color="muted">{body}</Txt></View>
      <Switch accessibilityLabel={title} disabled={disabled} value={consents[k]} onValueChange={(v) => setConsent(k, v)} trackColor={{ true: t.primary, false: t.surfaceStrong }} thumbColor="#fff" />
    </Card>
  );
  const doExport = async () => { setBusy('export'); try { notify('Data export', await shareExport()); } catch (e) { notify('Data export', (e as Error).message); } finally { setBusy(null); } };
  const doDelete = () => confirmAction(
    'Delete account permanently?',
    session?.mode === 'cloud'
      ? 'This deletes your account, plan, history, photos and AI conversations from our servers and this device. It cannot be undone. Active subscriptions must be cancelled separately in the App Store or Google Play.'
      : guest ? 'This deletes everything you did as a guest on this device. It cannot be undone.' : 'This deletes your device account and all AURA data on this device. It cannot be undone.',
    'Delete everything',
    async () => {
      setBusy('delete');
      try { await deleteAccount(); router.replace('/welcome'); } catch (e) { notify('Account deletion', (e as Error).message); } finally { setBusy(null); }
    },
  );
  return (
    <Screen header={<Header title="Privacy & data" onBack={() => router.back()} />}>
      <Card highlight>
        <Txt v="small" color="muted">{guest ? 'Using AURA as' : 'Signed in as'}</Txt>
        <Txt v="h3">{guest ? 'Guest' : session?.email}</Txt>
        <Txt v="small" color="muted" style={{ marginTop: space(1) }}>{guest ? 'No account yet — your data is stored only on this device. Create a free account to keep it.' : session?.mode === 'cloud' ? 'Cloud account — your data is backed up to your private, access-controlled storage.' : 'Device account — your data is stored only on this device. Deleting the app deletes it.'}</Txt>
      </Card>
      <SectionTitle title="Your choices" />
      <Toggle k="aiPersonalisation" title="AI personalisation" body="Send a short summary of your plan and today's tasks with AI coach questions so answers fit you. Off: the coach answers generally." />
      <Toggle k="cloudBackup" title="Cloud backup" body={session?.mode === 'cloud' ? 'Sync your data to your account so it survives a new phone.' : 'Available with a cloud account.'} disabled={session?.mode !== 'cloud'} />
      <Toggle k="photos" title="Progress photos" body="Allow storing progress photos. They're private, never used for AI, and never shared." />
      {consents.recordedAt ? <Txt v="tiny" color="faint" style={{ marginTop: space(2) }}>Last updated {new Date(consents.recordedAt).toLocaleString()}</Txt> : null}

      <SectionTitle title="Your data" />
      <Button label="Export my data" variant="secondary" icon="download" loading={busy === 'export'} onPress={doExport} />
      <Button label={`Clear AI conversation${chatCount ? ` (${chatCount})` : ''}`} variant="secondary" icon="chatbubbles" disabled={!chatCount} onPress={() => confirmAction('Clear conversation?', 'Your AURA assistant history on this device will be removed.', 'Clear', () => useData.getState().clearChat())} style={{ marginTop: space(2) }} />
      <Txt v="small" color="faint" style={{ marginTop: space(3) }}>AURA gives general wellbeing guidance, not medical, dietetic or mental health advice. We never sell your data. You can ask for a copy, correction or deletion of your data at any time.</Txt>

      <SectionTitle title="Account" />
      {guest ? (
        <Button label="Create free account" icon="shield-checkmark" onPress={() => askForAccount('backup')} />
      ) : (
        <Button label="Sign out" variant="secondary" icon="log-out" onPress={async () => { await signOutUser(); router.replace('/welcome'); }} />
      )}
      <Button label={guest ? 'Delete my guest data' : 'Delete account'} variant="danger" icon="trash" loading={busy === 'delete'} onPress={doDelete} style={{ marginTop: space(2) }} />
    </Screen>
  );
}
