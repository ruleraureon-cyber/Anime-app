import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { confirmAction } from '@/components/confirm';
import { ExerciseSheet } from '@/components/categories/Physique';
import { Button, Card, Empty, Header, ProgressBar, Screen, Txt, tap } from '@/components/ui';
import { getExercise } from '@/core/content';
import { today } from '@/core/dates';
import { personalBests, setScore } from '@/core/progress';
import type { SetLog } from '@/core/types';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';


function NumIn({ value, onChange, placeholder, label }: { value: string; onChange: (s: string) => void; placeholder: string; label: string }) {
  const t = useTheme();
  return <TextInput accessibilityLabel={label} value={value} onChangeText={(s) => onChange(s.replace(/[^0-9.]/g, ''))} placeholder={placeholder} placeholderTextColor={t.textFaint} keyboardType="numeric"
    style={{ width: 64, borderWidth: 1, borderColor: t.border, borderRadius: radius.sm, paddingVertical: 8, textAlign: 'center', color: t.text, backgroundColor: t.surface }} />;
}

function SetRow({ exerciseId, index, target, metric, weighted, logged }: { exerciseId: string; index: number; target: number; metric: 'reps' | 'seconds'; weighted: boolean; logged?: SetLog }) {
  const t = useTheme();
  const [val, setVal] = useState(String(logged ? (metric === 'reps' ? logged.reps : logged.seconds) ?? target : target));
  const [kg, setKg] = useState(logged?.weightKg != null ? String(logged.weightKg) : '');
  const done = !!logged;
  const toggle = () => {
    tap();
    if (done) return useData.getState().removeSet(exerciseId, index);
    const n = Number(val);
    if (!n || n <= 0) return;
    useData.getState().logSet({ exerciseId, setIndex: index, ...(metric === 'reps' ? { reps: n } : { seconds: n }), ...(weighted && kg ? { weightKg: Number(kg) } : {}) });
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), marginTop: space(2) }}>
      <Txt color="muted" style={{ width: 44 }}>Set {index + 1}</Txt>
      <NumIn label={`Set ${index + 1} ${metric}`} value={val} onChange={setVal} placeholder={String(target)} />
      <Txt v="small" color="muted">{metric === 'reps' ? 'reps' : 'sec'}</Txt>
      {weighted ? <><NumIn label={`Set ${index + 1} weight`} value={kg} onChange={setKg} placeholder="kg" /><Txt v="small" color="muted">kg</Txt></> : null}
      <View style={{ flex: 1 }} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`Mark set ${index + 1} ${done ? 'not done' : 'done'}`} onPress={toggle} hitSlop={8}>
        <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={30} color={done ? t.success : t.textMuted} />
      </Pressable>
    </View>
  );
}

function RestTimer() {
  const t = useTheme();
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <Ionicons name="timer-outline" size={22} color={t.primary} />
      <Txt v="h3" style={{ flex: 1 }}>{left > 0 ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Rest timer'}</Txt>
      {[60, 90, 120].map((s) => <Button key={s} label={`${s}s`} variant="ghost" onPress={() => setLeft(s)} />)}
      {left > 0 ? <Button label="Stop" variant="ghost" onPress={() => setLeft(0)} /> : null}
    </Card>
  );
}

export default function WorkoutScreen() {
  const active = useData((s) => s.activeWorkout);
  const plan = useData((s) => s.plan);
  const workouts = useData((s) => s.workouts);
  const [info, setInfo] = useState<string | null>(null);
  const [startFailed, setStartFailed] = useState(false);
  useEffect(() => { if (!useData.getState().activeWorkout && !useData.getState().startWorkout(today())) setStartFailed(true); }, []);
  const prevBest = useMemo(() => new Map(personalBests(workouts).latest.map((p) => [p.exerciseId, p.value])), [workouts]);

  if (!plan || startFailed || !active) {
    return (
      <Screen header={<Header title="Workout" onBack={() => router.back()} />}>
        {startFailed ? <Empty icon="bed" title="No workout scheduled today" body="Today is a recovery day, or today's workout is already done or skipped. You can reschedule workouts from Home." action="Back to Home" onAction={() => router.replace('/home')} /> : null}
      </Screen>
    );
  }
  const totalSets = active.template.items.reduce((a, i) => a + i.sets, 0);
  const finish = () => {
    const log = useData.getState().finishWorkout();
    if (!log) return;
    const newPbs = log.sets.filter((s) => setScore(s) > (prevBest.get(s.exerciseId) ?? 0) && prevBest.has(s.exerciseId)).length;
    router.replace({ pathname: '/progress', params: { finished: '1', pbs: String(newPbs) } });
  };
  return (
    <Screen header={<Header title={active.template.name} subtitle={`${active.sets.length} of ${totalSets} sets · ~${active.template.estMinutes} min`} onBack={() => router.back()} />}>
      <ProgressBar value={active.sets.length / totalSets} />
      <View style={{ marginTop: space(4) }}><RestTimer /></View>
      {active.template.items.map((it) => {
        const e = getExercise(it.exerciseId);
        if (!e) return null;
        const target = it.reps ?? it.seconds ?? 10;
        return (
          <Card key={it.exerciseId} style={{ marginTop: space(4) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Txt v="h3">{e.name}</Txt>
                <Txt v="small" color="muted">{it.sets} × {it.reps ? `${it.reps} reps` : `${it.seconds}s`} · rest {it.restSec}s</Txt>
              </View>
              <Button label="How to" variant="ghost" icon="information-circle" onPress={() => setInfo(e.id)} />
            </View>
            {Array.from({ length: it.sets }, (_, i) => (
              <SetRow key={i} exerciseId={e.id} index={i} target={target} metric={e.metric} weighted={e.weighted} logged={active.sets.find((s) => s.exerciseId === e.id && s.setIndex === i)} />
            ))}
          </Card>
        );
      })}
      <Button label={active.sets.length ? 'Finish workout' : 'Log at least one set to finish'} icon="flag" disabled={!active.sets.length} onPress={finish} style={{ marginTop: space(6) }} />
      <Button label="Discard workout" variant="ghost" onPress={() => confirmAction('Discard workout?', 'Sets logged in this session will be removed. Your plan is unchanged.', 'Discard', () => { useData.getState().cancelWorkout(); router.back(); })} style={{ marginTop: space(2) }} />
      <Txt v="small" color="faint" center style={{ marginTop: space(3) }}>Stop any exercise that causes pain. Logged sets are saved even if you leave this screen.</Txt>
      <ExerciseSheet id={info} onClose={() => setInfo(null)} />
    </Screen>
  );
}
