import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { EXERCISES, getExercise } from '@/core/content';
import { DAY_NAMES, today, weekday } from '@/core/dates';
import { todaysWorkout } from '@/core/dailyTasks';
import type { Exercise } from '@/core/types';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';
import { Sheet } from '../Sheet';
import { Button, Card, Chip, Empty, Segmented, Txt } from '../ui';

export function ExerciseSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const e = id ? getExercise(id) : null;
  if (!e) return null;
  return (
    <Sheet visible={!!id} onClose={onClose} title={e.name}>
      <Txt v="small" color="muted">{e.muscles.join(' · ')} · {e.equipment.length ? e.equipment.join(', ') : 'no equipment'}</Txt>
      <Txt v="h3" style={{ marginTop: space(4) }}>How to</Txt>
      {e.steps.map((s, i) => <Txt key={i} style={{ marginTop: space(2) }}>{i + 1}. {s}</Txt>)}
      <Txt v="h3" style={{ marginTop: space(4) }}>Safety cues</Txt>
      {e.cues.map((c) => <Txt key={c} color="muted" style={{ marginTop: space(1) }}>• {c}</Txt>)}
      {e.regression ? <Txt v="small" color="primary" style={{ marginTop: space(4) }}>Easier: {getExercise(e.regression)?.name}</Txt> : null}
      {e.progression ? <Txt v="small" color="gold" style={{ marginTop: space(1) }}>Harder: {getExercise(e.progression)?.name}</Txt> : null}
      <Txt v="small" color="faint" style={{ marginTop: space(4) }}>Stop if you feel pain. AURA's guidance is general and not a substitute for in-person coaching.</Txt>
    </Sheet>
  );
}

export function Physique() {
  const t = useTheme();
  const plan = useData((s) => s.plan)!;
  const logs = useData((s) => s.taskLogs);
  const workouts = useData((s) => s.workouts);
  const assessment = useData((s) => s.assessment);
  const [tab, setTab] = useState<'plan' | 'library' | 'history'>('plan');
  const [sheet, setSheet] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [pattern, setPattern] = useState<Exercise['pattern'] | 'all'>('all');
  const todayW = todaysWorkout(plan, today(), logs);
  const lib = useMemo(() => EXERCISES.filter((e) => (pattern === 'all' || e.pattern === pattern) && e.name.toLowerCase().includes(q.toLowerCase())), [q, pattern]);
  const equip = assessment?.location === 'home' ? assessment.equipment : null;

  return (
    <>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'plan', label: 'Programme' }, { value: 'library', label: 'Exercises' }, { value: 'history', label: 'History' }]} />
      {tab === 'plan' && (
        <View style={{ marginTop: space(5) }}>
          {todayW ? <Button label={`Start today's workout: ${todayW.name}`} icon="play" onPress={() => router.push('/workout')} style={{ marginBottom: space(4) }} /> : <Card style={{ marginBottom: space(4) }}><Txt>No workout today. Rest and recovery are part of progress.</Txt></Card>}
          {plan.physique.trainingDays.map((d) => {
            const w = plan.physique.schedule[String(d)];
            const isToday = weekday(today()) === d;
            return (
              <Card key={d} highlight={isToday} style={{ marginBottom: space(3) }}>
                <Txt v="tiny" color={isToday ? 'gold' : 'muted'}>{DAY_NAMES[d].toUpperCase()}{isToday ? ' · TODAY' : ''}</Txt>
                <Txt v="h3" style={{ marginTop: 2 }}>{w.name} · ~{w.estMinutes} min</Txt>
                {w.items.map((it) => (
                  <Txt key={it.exerciseId} v="small" color="muted" style={{ marginTop: space(1.5) }} >
                    <Txt v="small" color="primary" >{getExercise(it.exerciseId)?.name}</Txt> · {it.sets} × {it.reps ? `${it.reps}` : `${it.seconds}s`}
                  </Txt>
                ))}
              </Card>
            );
          })}
          {plan.physique.notes.map((n) => <Txt key={n} v="small" color="muted" style={{ marginTop: space(1) }}>• {n}</Txt>)}
          <Txt v="small" color="muted" style={{ marginTop: space(1) }}>• {plan.physique.progression}</Txt>
          <Button label="Change schedule or equipment" variant="secondary" icon="options" onPress={() => router.push('/edit-plan')} style={{ marginTop: space(5) }} />
        </View>
      )}
      {tab === 'library' && (
        <View style={{ marginTop: space(5) }}>
          <TextInput accessibilityLabel="Search exercises" value={q} onChangeText={setQ} placeholder="Search exercises" placeholderTextColor={t.textFaint} style={{ borderWidth: 1, borderColor: t.border, borderRadius: radius.pill, paddingHorizontal: space(4), paddingVertical: 11, color: t.text, backgroundColor: t.surface }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginVertical: space(3) }}>
            {(['all', 'push', 'pull', 'legs', 'core', 'cardio', 'mobility'] as const).map((p) => <Chip key={p} small label={p[0].toUpperCase() + p.slice(1)} selected={pattern === p} onPress={() => setPattern(p)} />)}
          </View>
          {lib.map((e) => {
            const available = !equip || e.equipment.every((x) => equip.includes(x));
            return (
              <Card key={e.id} style={{ marginBottom: space(2), opacity: available ? 1 : 0.55 }} onPress={() => setSheet(e.id)} accessibilityLabel={e.name}>
                <Txt v="h3">{e.name}</Txt>
                <Txt v="small" color="muted">{e.muscles.slice(0, 3).join(', ')} · Level {e.level}{available ? '' : ' · needs equipment'}</Txt>
              </Card>
            );
          })}
        </View>
      )}
      {tab === 'history' && (
        <View style={{ marginTop: space(5) }}>
          {workouts.length === 0 ? <Empty icon="barbell" title="No workouts yet" body="Your logged workouts will appear here." /> : [...workouts].reverse().map((w) => (
            <Card key={w.id} style={{ marginBottom: space(2) }}>
              <Txt v="h3">{w.templateName}</Txt>
              <Txt v="small" color="muted">{w.date} · {w.sets.length} sets · {Math.max(1, Math.round((new Date(w.finishedAt).getTime() - new Date(w.startedAt).getTime()) / 60000))} min</Txt>
            </Card>
          ))}
          {workouts.length ? <Button label="See strength progress" variant="secondary" icon="trending-up" onPress={() => router.push('/progress')} style={{ marginTop: space(3) }} /> : null}
        </View>
      )}
      <ExerciseSheet id={sheet} onClose={() => setSheet(null)} />
    </>
  );
}
