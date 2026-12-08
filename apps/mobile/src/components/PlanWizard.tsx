import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { CHARACTERS } from '@/core/content';
import { DAY_NAMES } from '@/core/dates';
import { DEFAULT_ASSESSMENT, MIN_AGE, validateAssessment } from '@/core/planGenerator';
import type { Assessment, Category, Equipment, MainGoal } from '@/core/types';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';
import { CharacterGrid } from './CharacterGrid';
import { InspirationSheet } from './InspirationSheet';
import { Button, Card, Chip, Field, Header, IconBadge, ProgressBar, Screen, Stepper, Txt, tap, type IconName } from './ui';

type StepId = 'about' | 'goal' | 'priorities' | 'experience' | 'location' | 'schedule' | 'characters' | 'style' | 'food' | 'body';

const GOALS: { v: MainGoal; label: string; icon: IconName; body: string }[] = [
  { v: 'build-muscle', label: 'Build muscle & strength', icon: 'barbell', body: 'Get stronger and more muscular' },
  { v: 'get-lean', label: 'Get lean & defined', icon: 'flame', body: 'Lose fat, keep strength' },
  { v: 'athletic', label: 'Athletic & capable', icon: 'flash', body: 'Fitter, faster, more agile' },
  { v: 'style-confidence', label: 'Style & confidence', icon: 'sparkles', body: 'Look and feel your best' },
  { v: 'discipline', label: 'Discipline & routine', icon: 'shield-checkmark', body: 'Build habits that stick' },
  { v: 'all-round', label: 'All-round transformation', icon: 'planet', body: 'A bit of everything' },
];
const PRIORITY: { v: Category; label: string; icon: IconName }[] = [
  { v: 'physique', label: 'Physique', icon: 'body' }, { v: 'appearance', label: 'Appearance', icon: 'happy' }, { v: 'fashion', label: 'Fashion', icon: 'shirt' },
  { v: 'nutrition', label: 'Nutrition', icon: 'nutrition' }, { v: 'lifestyle', label: 'Lifestyle', icon: 'sunny' }, { v: 'mindset', label: 'Mindset', icon: 'bulb' },
];
const EQUIPMENT: { v: Equipment; label: string }[] = [
  { v: 'dumbbells', label: 'Dumbbells' }, { v: 'bench', label: 'Bench' }, { v: 'pullup-bar', label: 'Pull-up bar' }, { v: 'band', label: 'Resistance band' }, { v: 'bar', label: 'Low bar / sturdy table' }, { v: 'rope', label: 'Skipping rope' },
];
const EXCLUDE = ['dairy', 'gluten', 'nuts', 'fish', 'egg', 'soy', 'sesame'];

function Option({ selected, title, body, icon, onPress }: { selected: boolean; title: string; body?: string; icon?: IconName; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={title} onPress={() => { tap(); onPress(); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: selected ? t.primary : t.border, backgroundColor: selected ? t.primarySoft : t.surface, marginBottom: space(2.5) }}>
      {icon ? <IconBadge icon={icon} /> : null}
      <View style={{ flex: 1 }}>
        <Txt v="h3">{title}</Txt>
        {body ? <Txt v="small" color="muted">{body}</Txt> : null}
      </View>
    </Pressable>
  );
}

export function PlanWizard({ mode }: { mode: 'onboarding' | 'edit' }) {
  const t = useTheme();
  const stored = useData((s) => s.assessment);
  const displayName = useData((s) => s.profile.displayName);
  const inspirations = useData((s) => s.inspirations);
  const custom = useData((s) => s.customCharacters);
  const { setAssessment, setDisplayName, buildDraftPlan } = useData.getState();
  const [a, setA] = useState<Assessment>(stored ?? DEFAULT_ASSESSMENT);
  const [name, setName] = useState(displayName);
  const [ageText, setAgeText] = useState(stored ? String(stored.age) : '');
  const [picking, setPicking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const up = (patch: Partial<Assessment>) => setA((cur) => ({ ...cur, ...patch }));
  const minor = Number(ageText) > 0 && Number(ageText) < 18;
  const steps: StepId[] = useMemo(() => ['about', 'goal', 'priorities', 'experience', 'location', 'schedule', 'characters', 'style', 'food', ...(minor ? [] : (['body'] as StepId[]))], [minor]);
  const [i, setI] = useState(0);
  const step = steps[Math.min(i, steps.length - 1)];
  const optional = ['style', 'food', 'body', 'characters'].includes(step);

  const next = () => {
    setError(null);
    if (step === 'about') {
      const age = Number(ageText);
      if (!Number.isFinite(age) || age <= 0) return setError('Please enter your age so AURA can keep your plan safe.');
      if (age < MIN_AGE) return setError(`AURA is for people aged ${MIN_AGE} and over.`);
      up({ age });
    }
    if (step === 'priorities' && a.priorities.length === 0) return setError('Choose at least one area.');
    if (i < steps.length - 1) return setI(i + 1);
    finish();
  };

  const finish = (skip = false) => {
    const age = Number(ageText) || a.age;
    const final: Assessment = skip ? { ...DEFAULT_ASSESSMENT, age, mainGoal: a.mainGoal } : { ...a, age };
    if (minor) { delete final.heightCm; delete final.weightKg; delete final.energySex; }
    const errs = validateAssessment(final);
    if (errs.length) return setError(errs[0]);
    setDisplayName(name.trim());
    setAssessment(final);
    buildDraftPlan();
    router.push({ pathname: '/plan-review', params: { mode } });
  };

  const titles: Record<StepId, [string, string]> = {
    about: ["Let's get to know you", 'Your age keeps your plan safe and age-appropriate.'],
    goal: ["What's your main goal?", 'You can change this any time.'],
    priorities: ['What do you want to work on?', 'Pick your priorities. Other areas stay out of your way.'],
    experience: ['How experienced are you with training?', 'This sets the right starting difficulty.'],
    location: ['Where will you train?', 'AURA only uses exercises you can actually do.'],
    schedule: ['How much time do you have?', 'Realistic beats ambitious.'],
    characters: ['Who inspires you?', 'Choose a character and what they inspire for you. You can skip this.'],
    style: ['Your style', 'Optional, for hairstyle, skincare and fashion suggestions.'],
    food: ['Food preferences', 'Optional, for meal suggestions.'],
    body: ['Optional details', 'Only used to estimate an energy and protein range. Skip if you prefer.'],
  };

  return (
    <Screen header={<Header title={mode === 'edit' ? 'Edit goals & schedule' : 'Build your plan'} subtitle={`Step ${i + 1} of ${steps.length}`} onBack={i > 0 ? () => setI(i - 1) : undefined} />} bottomInset={false}>
      <ProgressBar value={(i + 1) / steps.length} height={4} />
      <Txt v="title" style={{ marginTop: space(6) }}>{titles[step][0]}</Txt>
      <Txt color="muted" style={{ marginTop: space(1), marginBottom: space(6) }}>{titles[step][1]}</Txt>

      {step === 'about' && (
        <>
          <Field label="What should we call you? (optional)" value={name} onChangeText={setName} placeholder="Your name" autoComplete="given-name" />
          <Field label="Your age" value={ageText} onChangeText={(x) => setAgeText(x.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" placeholder="e.g. 24" />
          {minor ? <Card><Txt v="small" color="muted">Because you're under 18, AURA uses age-appropriate settings: no calorie targets, no maximal or barbell lifting, and more sleep.</Txt></Card> : null}
        </>
      )}
      {step === 'goal' && GOALS.map((g) => <Option key={g.v} selected={a.mainGoal === g.v} title={g.label} body={g.body} icon={g.icon} onPress={() => up({ mainGoal: g.v })} />)}
      {step === 'priorities' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2.5) }}>
          {PRIORITY.map((p) => <Chip key={p.v} label={p.label} icon={p.icon} selected={a.priorities.includes(p.v)} onPress={() => up({ priorities: a.priorities.includes(p.v) ? a.priorities.filter((x) => x !== p.v) : [...a.priorities, p.v] })} />)}
        </View>
      )}
      {step === 'experience' && ([['beginner', 'Beginner', 'New to training or returning after a long break'], ['intermediate', 'Intermediate', 'Training consistently for 6+ months'], ['advanced', 'Advanced', 'Years of structured training']] as const).map(([v, l, b]) => (
        <Option key={v} selected={a.experience === v} title={l} body={b} onPress={() => up({ experience: v })} />
      ))}
      {step === 'location' && (
        <>
          {([['home', 'At home', 'home'], ['gym', 'At a gym', 'barbell'], ['both', 'Both', 'swap-horizontal']] as const).map(([v, l, ic]) => <Option key={v} selected={a.location === v} title={l} icon={ic} onPress={() => up({ location: v })} />)}
          {a.location === 'home' && (
            <>
              <Txt v="h3" style={{ marginTop: space(4), marginBottom: space(3) }}>Equipment at home (optional)</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                {EQUIPMENT.map((e) => <Chip key={e.v} label={e.label} selected={a.equipment.includes(e.v)} onPress={() => up({ equipment: a.equipment.includes(e.v) ? a.equipment.filter((x) => x !== e.v) : [...a.equipment, e.v] })} />)}
              </View>
              <Txt v="small" color="faint" style={{ marginTop: space(2) }}>No equipment? No problem: every exercise has a bodyweight option.</Txt>
            </>
          )}
        </>
      )}
      {step === 'schedule' && (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt v="h3">Training days a week</Txt>
            <Stepper value={a.daysPerWeek} min={1} max={6} onChange={(n) => up({ daysPerWeek: n, preferredDays: undefined })} />
          </Card>
          <Txt v="small" color="muted" style={{ marginTop: space(4), marginBottom: space(2) }}>Preferred days (optional, pick {a.daysPerWeek})</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {DAY_NAMES.map((d, idx) => {
              const sel = a.preferredDays?.includes(idx) ?? false;
              return <Chip key={d} label={d} selected={sel} onPress={() => {
                const cur = a.preferredDays ?? [];
                const nextDays = sel ? cur.filter((x) => x !== idx) : cur.length < a.daysPerWeek ? [...cur, idx] : cur;
                up({ preferredDays: nextDays });
              }} />;
            })}
          </View>
          <Txt v="small" color="muted" style={{ marginTop: space(5), marginBottom: space(2) }}>Session length</Txt>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {([15, 30, 45, 60] as const).map((m) => <Chip key={m} label={`${m} min`} selected={a.minutesPerSession === m} onPress={() => up({ minutesPerSession: m })} />)}
          </View>
          <Txt v="small" color="muted" style={{ marginTop: space(5), marginBottom: space(2) }}>Usual wake-up time</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {['05:30', '06:00', '06:30', '07:00', '07:30', '08:00', '09:00'].map((w) => <Chip key={w} label={w} selected={a.wakeTime === w} onPress={() => up({ wakeTime: w })} />)}
          </View>
        </>
      )}
      {step === 'characters' && (
        <>
          {inspirations.length ? <Txt v="small" color="primary" style={{ marginBottom: space(3) }}>{inspirations.length} selected</Txt> : null}
          <CharacterGrid characters={[...custom, ...CHARACTERS]} selectedIds={inspirations.map((x) => x.characterId)} onPress={(c) => setPicking(c.id)} />
          <Button label="Create your own inspiration" variant="secondary" icon="add" onPress={() => router.push('/custom-inspiration')} style={{ marginTop: space(4) }} />
        </>
      )}
      {step === 'style' && (
        <>
          <Txt v="small" color="muted" style={{ marginBottom: space(2) }}>Fashion suggestions</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
            {([['menswear', 'Menswear'], ['womenswear', 'Womenswear'], ['both', 'Show both']] as const).map(([v, l]) => <Chip key={v} label={l} selected={a.fashionFit === v} onPress={() => up({ fashionFit: v })} />)}
          </View>
          <Txt v="small" color="muted" style={{ marginTop: space(5), marginBottom: space(2) }}>Budget</Txt>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {([['budget', 'Affordable'], ['premium', 'Premium']] as const).map(([v, l]) => <Chip key={v} label={l} selected={a.fashionBudget === v} onPress={() => up({ fashionBudget: v })} />)}
          </View>
          <Txt v="small" color="muted" style={{ marginTop: space(5), marginBottom: space(2) }}>Skin type</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
            {(['oily', 'dry', 'combination', 'sensitive', 'normal', 'unsure'] as const).map((v) => <Chip key={v} label={v[0].toUpperCase() + v.slice(1)} selected={a.skinType === v} onPress={() => up({ skinType: v })} />)}
          </View>
          <Txt v="small" color="muted" style={{ marginTop: space(5), marginBottom: space(2) }}>Hair type</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
            {(['straight', 'wavy', 'curly', 'coily', 'unsure'] as const).map((v) => <Chip key={v} label={v[0].toUpperCase() + v.slice(1)} selected={a.hairType === v} onPress={() => up({ hairType: v })} />)}
          </View>
        </>
      )}
      {step === 'food' && (
        <>
          {([['omnivore', 'I eat everything'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']] as const).map(([v, l]) => <Option key={v} selected={a.diet === v} title={l} onPress={() => up({ diet: v })} />)}
          <Txt v="small" color="muted" style={{ marginTop: space(3), marginBottom: space(2) }}>Exclude these foods</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
            {EXCLUDE.map((x) => <Chip key={x} label={x[0].toUpperCase() + x.slice(1)} selected={a.exclusions.includes(x)} onPress={() => up({ exclusions: a.exclusions.includes(x) ? a.exclusions.filter((y) => y !== x) : [...a.exclusions, x] })} />)}
          </View>
        </>
      )}
      {step === 'body' && (
        <>
          <Field label="Height (cm)" keyboardType="number-pad" value={a.heightCm ? String(a.heightCm) : ''} onChangeText={(x) => up({ heightCm: Number(x.replace(/[^0-9]/g, '')) || undefined })} placeholder="Optional" />
          <Field label="Weight (kg)" keyboardType="decimal-pad" value={a.weightKg ? String(a.weightKg) : ''} onChangeText={(x) => up({ weightKg: Number(x.replace(/[^0-9.]/g, '')) || undefined })} placeholder="Optional" />
          <Txt v="small" color="muted" style={{ marginBottom: space(2) }}>For the energy formula (optional)</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap', marginBottom: space(4) }}>
            {([['male', 'Male'], ['female', 'Female'], [undefined, 'Prefer not to say']] as const).map(([v, l]) => <Chip key={l} label={l} selected={a.energySex === v} onPress={() => up({ energySex: v })} />)}
          </View>
          <Txt v="small" color="muted" style={{ marginBottom: space(2) }}>Daily activity outside training</Txt>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
            {([['low', 'Mostly sitting'], ['moderate', 'On my feet some'], ['high', 'Very active']] as const).map(([v, l]) => <Chip key={v} label={l} selected={(a.activity ?? 'moderate') === v} onPress={() => up({ activity: v })} />)}
          </View>
        </>
      )}

      {error ? <Txt color="danger" style={{ marginTop: space(4) }}>{error}</Txt> : null}
      <Button label={i === steps.length - 1 ? 'Create my plan' : 'Continue'} onPress={next} style={{ marginTop: space(8) }} />
      {optional ? <Button label="Skip this step" variant="ghost" onPress={() => (i < steps.length - 1 ? setI(i + 1) : finish())} style={{ marginTop: space(2) }} /> : null}
      {mode === 'onboarding' && step !== 'about' && step !== 'goal' ? (
        <Pressable accessibilityRole="button" onPress={() => finish(true)} style={{ padding: space(3) }}>
          <Txt v="small" center color="faint">Skip the rest and use simple defaults</Txt>
        </Pressable>
      ) : null}
      <View style={{ height: space(8), backgroundColor: t.bg }} />
      <InspirationSheet characterId={picking} onClose={() => setPicking(null)} />
    </Screen>
  );
}
