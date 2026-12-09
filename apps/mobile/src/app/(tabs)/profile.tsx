import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { AVATAR_DEFAULT, Avatar } from '@/components/art';
import { Card, Divider, Field, ListRow, ProgressBar, Screen, SectionTitle, Txt, Button } from '@/components/ui';
import { findCharacter } from '@/core/content';
import { achievementProgress, xpAndLevel } from '@/core/progress';
import { signOutUser } from '@/services/account';
import { askForAccount } from '@/components/AuthForm';
import { cloudEnabled } from '@/services/config';
import { useData } from '@/state/data';
import { usePremium, useStats } from '@/state/hooks';
import { useSession } from '@/state/session';
import { space, useTheme } from '@/theme/theme';

export default function Profile() {
  const t = useTheme();
  const session = useSession((s) => s.session);
  const profile = useData((s) => s.profile);
  const inspirations = useData((s) => s.plan?.inspirations ?? s.inspirations);
  const custom = useData((s) => s.customCharacters);
  const devPreview = useData((s) => s.settings.devPremiumPreview);
  const premium = usePremium();
  const { stats } = useStats();
  const { xp, level, nextLevelXp } = xpAndLevel(stats);
  const prevXp = Math.pow(level - 1, 2) * 50;
  const unlocked = achievementProgress(stats).filter((a) => a.unlocked);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.displayName);

  return (
    <Screen>
      <Txt v="title" style={{ marginTop: space(2) }}>Profile</Txt>
      <Card style={{ marginTop: space(4), flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit avatar in Future Self Studio" onPress={() => router.push('/future-self')}>
          <Avatar config={profile.avatar ?? AVATAR_DEFAULT} size={84} />
        </Pressable>
        <View style={{ flex: 1 }}>
          {editing ? (
            <>
              <Field label="Display name" value={name} onChangeText={setName} maxLength={40} autoFocus />
              <Button label="Save" onPress={() => { useData.getState().setDisplayName(name.trim()); setEditing(false); }} disabled={!name.trim()} />
            </>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Edit display name" onPress={() => { setName(profile.displayName); setEditing(true); }}>
              <Txt v="h2">{profile.displayName || 'Add your name'} <Txt v="small" color="primary">Edit</Txt></Txt>
            </Pressable>
          )}
          <Txt v="small" color={premium ? 'gold' : 'muted'}>{premium ? 'Premium member' : 'Free plan'} · Level {level}</Txt>
          <ProgressBar value={(xp - prevXp) / Math.max(1, nextLevelXp - prevXp)} color={t.gold} height={6} />
          <Txt v="tiny" color="faint" style={{ marginTop: 2 }}>{xp} / {nextLevelXp} XP</Txt>
        </View>
      </Card>

      {session?.mode === 'guest' ? (
        <Card highlight style={{ marginTop: space(4) }}>
          <Txt v="h3">You're trying AURA as a guest</Txt>
          <Txt v="small" color="muted" style={{ marginTop: space(1) }}>Everything you do is saved on this device. Create a free account to keep it safe and unlock progress photos, more coaching and saved looks.</Txt>
          <Button label="Create free account" icon="shield-checkmark" onPress={() => askForAccount('progress')} style={{ marginTop: space(3) }} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/sign-in')} style={{ paddingTop: space(3) }}>
            <Txt v="small" center color="primary">I already have an account · Sign in</Txt>
          </Pressable>
        </Card>
      ) : null}

      <SectionTitle title="Achievements" action={`${unlocked.length} unlocked`} onAction={() => router.push('/achievements')} />
      <Card onPress={() => router.push('/achievements')} accessibilityLabel="Open achievements">
        <Txt>{unlocked.length ? unlocked.slice(-3).map((a) => a.achievement.name).join(' · ') : 'Complete your first task to unlock your first achievement.'}</Txt>
        <Txt v="small" color="muted" style={{ marginTop: space(1) }}>{stats.tasksCompleted} tasks · {stats.workouts} workouts · {stats.streak}-day streak</Txt>
      </Card>

      <SectionTitle title="Inspirations" action="Change" onAction={() => router.push('/discover')} />
      <Card>
        {inspirations.length ? inspirations.map((i) => {
          const c = findCharacter(i.characterId, custom);
          return c ? <Txt key={i.characterId} style={{ marginBottom: 4 }}>{c.name} <Txt v="small" color="muted">· {i.aspects.join(', ')}</Txt></Txt> : null;
        }) : <Txt color="muted">No inspiration selected — your plan uses your own goals.</Txt>}
      </Card>

      <SectionTitle title="Your plan" />
      <Card style={{ padding: 0 }}>
        <ListRow icon="options" title="Edit goals & schedule" subtitle="Review changes before they apply" onPress={() => router.push('/edit-plan')} />
        <Divider />
        <ListRow icon="trending-up" title="Progress" onPress={() => router.push('/progress')} />
        <Divider />
        <ListRow icon="shirt" title="Wardrobe" onPress={() => router.push('/wardrobe')} />
        <Divider />
        <ListRow icon="color-wand" title="Future Self Studio" onPress={() => router.push('/future-self')} />
      </Card>

      <SectionTitle title="Settings" />
      <Card style={{ padding: 0 }}>
        <ListRow icon="notifications" title="Reminders" onPress={() => router.push('/notifications')} />
        <Divider />
        <ListRow icon="diamond" title="Premium" subtitle={premium ? 'Active' : 'Restore or upgrade'} onPress={() => router.push('/premium')} />
        <Divider />
        <ListRow icon="shield-checkmark" title="Privacy & data" subtitle="Consents, export, delete account" onPress={() => router.push('/privacy')} />
        <Divider />
        <ListRow icon="help-circle" title="Help & questions" subtitle="Ask AURA or browse answers" onPress={() => router.push({ pathname: '/assistant', params: { from: '/profile' } })} />
        <Divider />
        {session?.mode === 'guest' ? null : <ListRow icon="log-out" title="Sign out" onPress={async () => { await signOutUser(); router.replace('/welcome'); }} />}
      </Card>

      {__DEV__ ? (
        <Card style={{ marginTop: space(4), flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ flex: 1 }}>
            <Txt v="h3">Developer: preview Premium</Txt>
            <Txt v="small" color="muted">Development builds only. Not present in release builds and never grants real access.</Txt>
          </View>
          <Switch accessibilityLabel="Preview Premium (developer)" value={devPreview} onValueChange={(v) => useData.getState().updateSettings({ devPremiumPreview: v })} />
        </Card>
      ) : null}
      <Txt v="tiny" color="faint" center style={{ marginTop: space(6) }}>
        {session?.mode === 'guest' ? 'Guest · data on this device' : `${session?.email} · ${session?.mode === 'cloud' ? 'Cloud account' : cloudEnabled() ? 'Device account' : 'Device account (cloud not configured)'}`}
      </Txt>
      <Txt v="tiny" color="faint" center style={{ marginTop: 2, marginBottom: space(20) }}>AURA uses original artwork. Characters belong to their respective owners; AURA is not affiliated with them.</Txt>
    </Screen>
  );
}
