import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { HABITS, findCharacter, getExercise, getHairstyle, getMeal, getPractice, getStyle } from '@/core/content';
import { DAY_NAMES } from '@/core/dates';
import { Button, Card, Chip, Empty, Header, Screen, SectionTitle, Txt } from '@/components/ui';
import { useData } from '@/state/data';
import { space, useTheme } from '@/theme/theme';

export default function PlanReview() {
  const t = useTheme();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const draft = useData((s) => s.draftPlan);
  const custom = useData((s) => s.customCharacters);
  const hasPlan = useData((s) => !!s.plan);
  const { activateDraft } = useData.getState();
  const [open, setOpen] = useState<string | null>(null);
  if (!draft) return <Screen header={<Header title="Your plan" />}><Empty icon="document-text" title="No plan to review" body="Answer a few questions to generate your plan." action="Build my plan" onAction={() => router.replace('/onboarding')} /></Screen>;

  const toggleHabit = (id: string) => {
    const ids = draft.habitIds.includes(id) ? draft.habitIds.filter((h) => h !== id) : [...draft.habitIds, id].slice(0, 6);
    if (!ids.length) return;
    useData.setState({ draftPlan: { ...draft, habitIds: ids } });
  };
  const activate = () => {
    const go = () => { activateDraft(); router.replace('/home'); };
    if (hasPlan && mode === 'edit') {
      Alert.alert('Replace your current plan?', 'Your history, workouts and achievements are kept. Your daily tasks will follow the new plan from today.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Activate', onPress: go }]);
    } else go();
  };

  return (
    <Screen header={<Header title="Review your plan" subtitle="Edit anything before you start" />}>
      <Card highlight>
        <Txt v="tiny" color="gold">YOUR TRANSFORMATION PLAN</Txt>
        <Txt v="h2" style={{ marginTop: space(2) }}>{draft.headline}</Txt>
        {draft.summary.map((s) => <Txt key={s} color="muted" style={{ marginTop: space(2) }}>• {s}</Txt>)}
      </Card>

      {draft.inspirations.length ? (
        <>
          <SectionTitle title="Inspirations" />
          {draft.inspirations.map((i) => {
            const c = findCharacter(i.characterId, custom);
            return c ? <Txt key={i.characterId} style={{ marginBottom: space(2) }}><Txt v="h3">{c.name}</Txt><Txt color="muted"> · {i.aspects.join(', ')}</Txt></Txt> : null;
          })}
        </>
      ) : null}

      <SectionTitle title="Weekly training" />
      {draft.physique.trainingDays.map((d) => {
        const w = draft.physique.schedule[String(d)];
        const isOpen = open === String(d);
        return (
          <Card key={d} style={{ marginBottom: space(2.5) }} onPress={() => setOpen(isOpen ? null : String(d))} accessibilityLabel={`${DAY_NAMES[d]}: ${w.name}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt v="h3" style={{ width: 48 }} color="primary">{DAY_NAMES[d]}</Txt>
              <View style={{ flex: 1 }}><Txt v="h3">{w.name}</Txt><Txt v="small" color="muted">{w.items.length} exercises · ~{w.estMinutes} min</Txt></View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={t.textMuted} />
            </View>
            {isOpen ? w.items.map((it) => (
              <Txt key={it.exerciseId} v="small" color="muted" style={{ marginTop: space(2), marginLeft: 48 }}>
                {getExercise(it.exerciseId)?.name} · {it.sets} × {it.reps ? `${it.reps} reps` : `${it.seconds}s`}
              </Txt>
            )) : null}
          </Card>
        );
      })}
      <Txt v="small" color="faint">{draft.physique.progression}</Txt>

      <SectionTitle title="Daily habits" />
      <Txt v="small" color="muted" style={{ marginBottom: space(3) }}>Tap to turn habits on or off. Home shows at most three a day.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {HABITS.filter((h) => draft.priorities.includes(h.category) || draft.habitIds.includes(h.id)).map((h) => <Chip key={h.id} label={h.name} selected={draft.habitIds.includes(h.id)} onPress={() => toggleHabit(h.id)} />)}
      </View>

      <SectionTitle title="Your style & care" />
      <Card>
        <Txt><Txt v="h3">Hairstyle: </Txt><Txt color="muted">{draft.appearance.hairstyleIds.map((h) => getHairstyle(h)?.name).join(', ')}</Txt></Txt>
        <Txt style={{ marginTop: space(2) }}><Txt v="h3">Style: </Txt><Txt color="muted">{draft.fashion.styleIds.map((s) => getStyle(s)?.name).join(', ')}</Txt></Txt>
        <Txt style={{ marginTop: space(2) }}><Txt v="h3">Mindset: </Txt><Txt color="muted">{draft.mindset.practiceIds.map((p) => getPractice(p)?.name).join(', ')}</Txt></Txt>
        <Txt style={{ marginTop: space(2) }}><Txt v="h3">Sleep: </Txt><Txt color="muted">{draft.lifestyle.sleepHours} h · wake {draft.lifestyle.wakeTime}</Txt></Txt>
      </Card>

      <SectionTitle title="Nutrition" />
      <Card>
        {draft.nutrition.guidance.map((g) => <Txt key={g} color="muted" style={{ marginBottom: space(2) }}>• {g}</Txt>)}
        {draft.nutrition.proteinG ? <Txt v="h3">Protein: {draft.nutrition.proteinG.min}–{draft.nutrition.proteinG.max} g/day</Txt> : null}
        <Txt v="small" color="faint" style={{ marginTop: space(2) }}>Meal ideas: {draft.nutrition.mealIds.map((m) => getMeal(m)?.name).join(', ')}</Txt>
      </Card>

      <SectionTitle title="Safety" />
      {draft.safetyNotes.map((n) => (
        <View key={n} style={{ flexDirection: 'row', gap: space(2), marginBottom: space(3) }}>
          <Ionicons name="shield-checkmark" size={16} color={t.gold} style={{ marginTop: 3 }} />
          <Txt v="small" color="muted" style={{ flex: 1 }}>{n}</Txt>
        </View>
      ))}

      <Button label={mode === 'edit' ? 'Activate updated plan' : 'Activate my plan'} icon="flash" onPress={activate} style={{ marginTop: space(6) }} />
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ padding: space(4) }}><Txt center color="muted">Change my answers</Txt></Pressable>
    </Screen>
  );
}
