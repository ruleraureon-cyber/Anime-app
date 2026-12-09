import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, View, useWindowDimensions } from 'react-native';
import { Bars, LineChart, Ring } from '@/components/charts';
import { confirmAction, notify } from '@/components/confirm';
import { Sheet } from '@/components/Sheet';
import { Button, Card, Chip, Empty, Field, Header, Screen, SectionTitle, Segmented, Txt } from '@/components/ui';
import { getExercise } from '@/core/content';
import { addDays, today } from '@/core/dates';
import { dayStats, personalBests, strengthHistory } from '@/core/progress';
import { deleteLocalPhoto, pickProgressPhoto } from '@/services/photos';
import { askForAccount } from '@/components/AuthForm';
import { useIsGuest } from '@/state/hooks';
import { useData } from '@/state/data';
import { useStats } from '@/state/hooks';
import { space, useTheme } from '@/theme/theme';

const num = (s: string) => { const n = Number(s); return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined; };

export default function ProgressScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ finished?: string; pbs?: string }>();
  const plan = useData((s) => s.plan);
  const logs = useData((s) => s.taskLogs);
  const workouts = useData((s) => s.workouts);
  const measurements = useData((s) => s.measurements);
  const photos = useData((s) => s.photos);
  const guest = useIsGuest();
  const photoConsent = useData((s) => s.settings.consents.photos);
  const { stats, adherence } = useStats();
  const [range, setRange] = useState<'week' | 'month' | 'all'>('week');
  const [mOpen, setMOpen] = useState(false);
  const [m, setM] = useState({ weightKg: '', waistCm: '', chestCm: '', armCm: '' });
  const [compare, setCompare] = useState<string[]>([]);

  const days = range === 'week' ? 7 : range === 'month' ? 30 : 90;
  const series = useMemo(() => dayStats(plan, addDays(today(), -(days - 1)), today(), logs), [plan, logs, days]);
  const planned = series.reduce((a, d) => a + d.planned, 0);
  const done = series.reduce((a, d) => a + d.done, 0);
  const chartW = width - space(5) * 2 - space(4) * 2;

  const tracked = useMemo(() => {
    const ids = new Set<string>();
    workouts.forEach((w) => w.sets.forEach((s) => ids.add(s.exerciseId)));
    return [...ids];
  }, [workouts]);
  const [ex, setEx] = useState<string | null>(null);
  const exId = ex ?? tracked[0] ?? null;
  const history = exId ? strengthHistory(workouts, exId) : [];
  const pbs = personalBests(workouts);

  const addPhoto = async (src: 'camera' | 'library') => {
    try {
      const uri = await pickProgressPhoto(src);
      if (uri) useData.getState().addPhoto({ date: today(), uri });
    } catch (e) { notify('Photo', (e as Error).message); }
  };
  const saveMeasurement = () => {
    const entry = { date: today(), weightKg: num(m.weightKg), waistCm: num(m.waistCm), chestCm: num(m.chestCm), armCm: num(m.armCm) };
    if (!entry.weightKg && !entry.waistCm && !entry.chestCm && !entry.armCm) return;
    useData.getState().addMeasurement(entry);
    setM({ weightKg: '', waistCm: '', chestCm: '', armCm: '' }); setMOpen(false);
  };
  const cmp = photos.filter((p) => compare.includes(p.id));

  return (
    <Screen header={<Header title="Progress" subtitle="Based only on what you've logged" onBack={() => router.back()} />}>
      {params.finished ? (
        <Card highlight style={{ marginBottom: space(4) }}>
          <Txt v="h3">Workout saved.</Txt>
          <Txt color="muted">{Number(params.pbs) > 0 ? `You beat ${params.pbs} previous best${Number(params.pbs) > 1 ? 's' : ''}.` : 'Consistency is what builds results — nice work showing up.'}</Txt>
          {guest ? (
            <>
              <Txt v="small" color="muted" style={{ marginTop: space(3) }}>You're trying AURA as a guest. A free account keeps this workout and your streak safe.</Txt>
              <Button label="Save my progress" icon="shield-checkmark" onPress={() => askForAccount('progress')} style={{ marginTop: space(2) }} />
            </>
          ) : null}
        </Card>
      ) : null}
      <Segmented value={range} onChange={setRange} options={[{ value: 'week', label: '7 days' }, { value: 'month', label: '30 days' }, { value: 'all', label: '90 days' }]} />
      <Card style={{ marginTop: space(4), flexDirection: 'row', alignItems: 'center', gap: space(4) }}>
        <Ring value={planned ? done / planned : 0} size={100} label={planned ? `${Math.round((done / planned) * 100)}%` : '–'} sub="adherence" />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt>{done} of {planned} planned tasks done</Txt>
          <Txt color="muted">Since you started: {adherence.pct}% ({adherence.done}/{adherence.planned})</Txt>
          <Txt color="muted">Current streak: {stats.streak} day{stats.streak === 1 ? '' : 's'}</Txt>
          <Txt color="muted">Workouts logged: {stats.workouts}</Txt>
        </View>
      </Card>
      {range === 'week' ? <Card style={{ marginTop: space(3) }}><Bars data={series.map((d) => ({ value: d.done, max: Math.max(1, d.planned), highlight: d.date === today() }))} labels={series.map((d) => ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(d.date + 'T12:00:00').getDay()])} /></Card> : null}
      <Txt v="small" color="faint" style={{ marginTop: space(2) }}>Progress measures how consistently you follow your plan. AURA doesn't estimate body changes it can't see.</Txt>

      <SectionTitle title="Strength" action={pbs.count ? `${pbs.count} personal bests` : undefined} />
      {tracked.length === 0 ? <Empty icon="barbell" title="No sets logged yet" body="Finish a workout to start tracking strength." /> : (
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginBottom: space(3) }}>
            {tracked.slice(0, 8).map((id) => <Chip key={id} small label={getExercise(id)?.name ?? id} selected={id === exId} onPress={() => setEx(id)} />)}
          </View>
          {history.length > 1 ? <LineChart points={history.map((h) => h.value)} width={chartW} /> : <Txt color="muted">Log this exercise in another session to see a trend.</Txt>}
          <Txt v="small" color="muted" style={{ marginTop: space(2) }}>{getExercise(exId!)?.weighted ? 'Estimated one-rep max (kg) when weight is logged, otherwise best reps.' : 'Best reps or seconds per session.'}</Txt>
        </Card>
      )}

      <SectionTitle title="Measurements" action="Add" onAction={() => setMOpen(true)} />
      {measurements.length === 0 ? <Txt color="muted">Optional. Add weight or tape measurements if they're useful to you — they're private.</Txt> : [...measurements].reverse().slice(0, 10).map((x) => (
        <Card key={x.id} style={{ marginBottom: space(2) }}>
          <Txt v="small" color="muted">{x.date}</Txt>
          <Txt>{[x.weightKg && `${x.weightKg} kg`, x.waistCm && `waist ${x.waistCm} cm`, x.chestCm && `chest ${x.chestCm} cm`, x.armCm && `arm ${x.armCm} cm`].filter(Boolean).join(' · ')}</Txt>
        </Card>
      ))}

      <SectionTitle title="Progress photos" />
      {guest ? (
        <Card>
          <Txt v="h3">See your transformation side by side</Txt>
          <Txt color="muted" style={{ marginTop: space(1) }}>Progress photos come with a free account, so they stay private and tied to you.</Txt>
          <Button label="Create free account" icon="camera" onPress={() => askForAccount('photos')} style={{ marginTop: space(3) }} />
        </Card>
      ) : !photoConsent ? (
        <Card>
          <Txt>Progress photos are optional and stay private. They're stored on this device{' '}and only backed up to your private cloud storage if cloud backup is on.</Txt>
          <Button label="Allow progress photos" variant="secondary" onPress={() => useData.getState().updateSettings({ consents: { ...useData.getState().settings.consents, photos: true, recordedAt: new Date().toISOString() } })} style={{ marginTop: space(3) }} />
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button label="Take photo" variant="secondary" icon="camera" onPress={() => addPhoto('camera')} style={{ flex: 1 }} />
            <Button label="Choose" variant="secondary" icon="images" onPress={() => addPhoto('library')} style={{ flex: 1 }} />
          </View>
          {photos.length > 1 ? <Txt v="small" color="muted" style={{ marginTop: space(3) }}>Tap two photos to compare them side by side. Long-press to delete.</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(3) }}>
            {[...photos].reverse().map((p) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Progress photo from ${p.date}`}
                onPress={() => setCompare((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id].slice(-2)))}
                onLongPress={() => confirmAction('Delete photo?', 'This permanently removes the photo from this device and your cloud backup.', 'Delete', () => { deleteLocalPhoto(p.uri); useData.getState().removePhoto(p.id); setCompare((c) => c.filter((x) => x !== p.id)); })}>
                <Image source={{ uri: p.uri }} style={{ width: (width - space(10) - space(4)) / 3, aspectRatio: 3 / 4, borderRadius: 12, borderWidth: compare.includes(p.id) ? 2 : 0, borderColor: t.gold }} />
                <Txt v="tiny" color="muted">{p.date}</Txt>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Sheet visible={cmp.length === 2} onClose={() => setCompare([])} title="Compare">
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          {cmp.sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
            <View key={p.id} style={{ flex: 1 }}>
              <Image source={{ uri: p.uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12 }} />
              <Txt v="small" color="muted" center>{p.date}</Txt>
            </View>
          ))}
        </View>
      </Sheet>
      <Sheet visible={mOpen} onClose={() => setMOpen(false)} title="Add measurement">
        <Field label="Weight (kg)" keyboardType="numeric" value={m.weightKg} onChangeText={(v) => setM({ ...m, weightKg: v })} />
        <Field label="Waist (cm)" keyboardType="numeric" value={m.waistCm} onChangeText={(v) => setM({ ...m, waistCm: v })} />
        <Field label="Chest (cm)" keyboardType="numeric" value={m.chestCm} onChangeText={(v) => setM({ ...m, chestCm: v })} />
        <Field label="Arm (cm)" keyboardType="numeric" value={m.armCm} onChangeText={(v) => setM({ ...m, armCm: v })} />
        <Button label="Save" onPress={saveMeasurement} />
      </Sheet>
      <Button label="View achievements" variant="ghost" icon="trophy" onPress={() => router.push('/achievements')} style={{ marginTop: space(6) }} />
    </Screen>
  );
}
