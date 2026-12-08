import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MEALS, getMeal } from '@/core/content';
import { today } from '@/core/dates';
import { mealFitsDiet } from '@/core/planGenerator';
import { useData } from '@/state/data';
import { space, useTheme } from '@/theme/theme';
import { Sheet } from '../Sheet';
import { Button, Card, Field, ProgressBar, Segmented, SectionTitle, Stepper, Txt } from '../ui';

const num = (s: string) => { const n = Number(s.replace(/[^0-9.]/g, '')); return Number.isFinite(n) && s.trim() ? Math.round(n) : undefined; };

export function Nutrition() {
  const t = useTheme();
  const plan = useData((s) => s.plan)!;
  const assessment = useData((s) => s.assessment);
  const meals = useData((s) => s.meals);
  const water = useData((s) => s.water[today()] ?? 0);
  const [tab, setTab] = useState<'today' | 'ideas'>('today');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [protein, setProtein] = useState('');
  const [kcal, setKcal] = useState('');
  const todays = meals.filter((m) => m.date === today());
  const p = todays.reduce((a, m) => a + (m.proteinG ?? 0), 0);
  const k = todays.reduce((a, m) => a + (m.kcal ?? 0), 0);
  const n = plan.nutrition;
  const ideas = MEALS.filter((m) => !assessment || mealFitsDiet(m, assessment.diet, assessment.exclusions));
  const save = () => {
    if (!name.trim()) return;
    useData.getState().addMeal({ date: today(), name: name.trim(), proteinG: num(protein), kcal: num(kcal) });
    setName(''); setProtein(''); setKcal(''); setOpen(false);
  };
  return (
    <>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'today', label: 'Today' }, { value: 'ideas', label: 'Meal ideas' }]} />
      {tab === 'today' && (
        <View style={{ marginTop: space(5) }}>
          <Card>
            <Txt v="tiny" color="muted">HYDRATION</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space(2) }}>
              <Txt v="h2" style={{ flex: 1 }}>{water} / {n.hydrationGlasses} glasses</Txt>
              <Stepper value={water} min={0} max={20} onChange={(v) => useData.getState().setWater(today(), v)} />
            </View>
            <ProgressBar value={Math.min(1, water / n.hydrationGlasses)} color={t.primary} />
          </Card>
          <Card style={{ marginTop: space(3) }}>
            <Txt v="tiny" color="muted">PROTEIN</Txt>
            {n.proteinG ? (
              <>
                <Txt v="h2" style={{ marginTop: space(1) }}>{p} g <Txt color="muted">of {n.proteinG.min}–{n.proteinG.max} g</Txt></Txt>
                <ProgressBar value={Math.min(1, p / n.proteinG.min)} color={t.gold} />
              </>
            ) : <Txt style={{ marginTop: space(1) }}>{p} g logged. Focus on a protein source with each meal.</Txt>}
            <Txt v="tiny" color="muted" style={{ marginTop: space(4) }}>ENERGY</Txt>
            {n.energyKcal ? <Txt style={{ marginTop: space(1) }}>{k} kcal logged · suggested range {n.energyKcal.min}–{n.energyKcal.max} kcal</Txt>
              : <Txt style={{ marginTop: space(1) }} color="muted">No calorie target is set for your profile. AURA focuses on regular, balanced meals instead.</Txt>}
          </Card>
          <SectionTitle title="Logged today" action={todays.length ? `${todays.length}` : undefined} />
          {todays.length === 0 ? <Txt color="muted">Nothing logged yet. Logging is optional — it simply helps you see patterns.</Txt> : todays.map((m) => (
            <Card key={m.id} style={{ marginBottom: space(2), flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Txt v="h3">{m.name}</Txt>
                <Txt v="small" color="muted">{m.proteinG != null ? `${m.proteinG} g protein` : 'protein not logged'}{m.kcal != null ? ` · ${m.kcal} kcal` : ''}</Txt>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${m.name}`} hitSlop={10} onPress={() => useData.getState().removeMeal(m.id)}>
                <Ionicons name="trash-outline" size={20} color={t.textMuted} />
              </Pressable>
            </Card>
          ))}
          <Button label="Log a meal" icon="add" onPress={() => setOpen(true)} style={{ marginTop: space(3) }} />
          <SectionTitle title="Your guidance" />
          {n.guidance.map((g) => <Txt key={g} style={{ marginBottom: space(2) }}>• {g}</Txt>)}
          <Txt v="small" color="faint" style={{ marginTop: space(2) }}>General guidance only, not medical or dietetic advice. If you have a medical condition, are pregnant, or have a history of disordered eating, please speak to a qualified professional.</Txt>
        </View>
      )}
      {tab === 'ideas' && (
        <View style={{ marginTop: space(5) }}>
          {[...n.mealIds.map((id) => getMeal(id)!).filter(Boolean), ...ideas.filter((m) => !n.mealIds.includes(m.id))].map((m) => (
            <Card key={m.id} style={{ marginBottom: space(3) }} highlight={n.mealIds.includes(m.id)}>
              <Txt v="tiny" color={n.mealIds.includes(m.id) ? 'gold' : 'muted'}>{m.slot.toUpperCase()}{n.mealIds.includes(m.id) ? ' · IN YOUR PLAN' : ''}</Txt>
              <Txt v="h3" style={{ marginTop: 2 }}>{m.name}</Txt>
              <Txt v="small" color="muted">~{m.protein} g protein · ~{m.kcal} kcal{m.contains.length ? ` · contains ${m.contains.join(', ')}` : ''}</Txt>
              <Txt v="small" style={{ marginTop: space(2) }}>{m.ingredients.join(', ')}</Txt>
              <Txt v="small" color="muted" style={{ marginTop: space(1) }}>{m.prep}</Txt>
              <Button label="Log this meal today" variant="ghost" icon="add" onPress={() => useData.getState().addMeal({ date: today(), name: m.name, proteinG: m.protein, kcal: m.kcal })} style={{ marginTop: space(2) }} />
            </Card>
          ))}
        </View>
      )}
      <Sheet visible={open} onClose={() => setOpen(false)} title="Log a meal">
        <Field label="What did you eat?" value={name} onChangeText={setName} placeholder="e.g. Chicken rice bowl" />
        <Field label="Protein (g, optional)" value={protein} onChangeText={setProtein} keyboardType="numeric" />
        <Field label="Calories (optional)" value={kcal} onChangeText={setKcal} keyboardType="numeric" />
        <Button label="Save" onPress={save} disabled={!name.trim()} />
      </Sheet>
    </>
  );
}
