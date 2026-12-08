import { router } from 'expo-router';
import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { Button, Card, Chip, Header, Screen, Txt } from '@/components/ui';
import { scheduleReminders } from '@/services/notifications';
import { useData } from '@/state/data';
import { space, useTheme } from '@/theme/theme';

const TIMES = ['06:30', '07:00', '07:30', '08:00', '09:00', '12:00', '18:00', '20:00'];

export default function NotificationsScreen() {
  const t = useTheme();
  const current = useData((s) => s.settings.notifications);
  const plan = useData((s) => s.plan);
  const [n, setN] = useState(current);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const res = await scheduleReminders({ ...n, trainingDays: plan?.physique.trainingDays ?? [] });
      useData.getState().updateSettings({ notifications: res.ok ? n : { ...n, daily: false, workout: false } });
      setStatus(res.ok ? (n.daily || n.workout ? 'Reminders saved.' : 'All reminders are off.') : res.reason ?? 'Could not schedule reminders.');
    } catch (e) {
      setStatus((e as Error).message);
    } finally { setBusy(false); }
  };
  const Row = ({ label, sub, value, onChange }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void }) => (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), marginTop: space(3) }}>
      <View style={{ flex: 1 }}><Txt v="h3">{label}</Txt><Txt v="small" color="muted">{sub}</Txt></View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: t.primary, false: t.surfaceStrong }} thumbColor="#fff" />
    </Card>
  );
  return (
    <Screen header={<Header title="Reminders" subtitle="Helpful nudges only — never promotional" onBack={() => router.back()} />}>
      <Row label="Daily plan reminder" sub="One gentle reminder to check today's tasks." value={n.daily} onChange={(v) => setN({ ...n, daily: v })} />
      {n.daily ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(3) }}>
          {TIMES.map((tm) => <Chip key={tm} small label={tm} selected={n.dailyTime === tm} onPress={() => setN({ ...n, dailyTime: tm })} />)}
        </View>
      ) : null}
      <Row label="Training day reminder" sub={`On your training days, an hour after your daily reminder time.`} value={n.workout} onChange={(v) => setN({ ...n, workout: v })} />
      <Button label="Save reminders" loading={busy} onPress={save} style={{ marginTop: space(6) }} />
      {status ? <Txt color="muted" center style={{ marginTop: space(3) }}>{status}</Txt> : null}
      <Txt v="small" color="faint" style={{ marginTop: space(6) }}>Reminders are scheduled on this device. You can also turn them off at any time in your phone's notification settings.</Txt>
    </Screen>
  );
}
