import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { CARE, HAIRSTYLES, getHairstyle } from '@/core/content';
import { useData } from '@/state/data';
import { space } from '@/theme/theme';
import { Button, Card, Segmented, SectionTitle, Txt } from '../ui';

function HabitToggle({ id, label }: { id: string; label: string }) {
  const on = useData((s) => !!s.plan?.habitIds.includes(id));
  return <Button label={on ? `${label}: in your daily plan ✓` : `Add ${label.toLowerCase()} to daily plan`} variant={on ? 'ghost' : 'secondary'} onPress={() => useData.getState().toggleHabit(id)} style={{ marginTop: space(3) }} />;
}

export function Appearance() {
  const plan = useData((s) => s.plan)!;
  const [tab, setTab] = useState<'skin' | 'hair' | 'grooming'>('skin');
  const [showAll, setShowAll] = useState(false);
  const hairIds = showAll ? HAIRSTYLES.map((h) => h.id) : plan.appearance.hairstyleIds;
  return (
    <>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'skin', label: 'Skin' }, { value: 'hair', label: 'Hair' }, { value: 'grooming', label: 'Grooming' }]} />
      {tab === 'skin' && (
        <View style={{ marginTop: space(5) }}>
          <Card highlight><Txt v="small" color="muted">Your skin type: {plan.appearance.skinType}</Txt><Txt style={{ marginTop: space(1) }}>{CARE.byType[plan.appearance.skinType]}</Txt></Card>
          <SectionTitle title="Morning" />
          {CARE.am.map((s, i) => <Card key={s.step} style={{ marginBottom: space(2) }}><Txt v="h3">{i + 1}. {s.step}</Txt><Txt v="small" color="muted">{s.detail}</Txt></Card>)}
          <HabitToggle id="skincare-am" label="Morning skincare" />
          <SectionTitle title="Evening" />
          {CARE.pm.map((s, i) => <Card key={s.step} style={{ marginBottom: space(2) }}><Txt v="h3">{i + 1}. {s.step}</Txt><Txt v="small" color="muted">{s.detail}</Txt></Card>)}
          <HabitToggle id="skincare-pm" label="Evening skincare" />
          <Txt v="small" color="faint" style={{ marginTop: space(4) }}>{CARE.disclaimer}</Txt>
        </View>
      )}
      {tab === 'hair' && (
        <View style={{ marginTop: space(5) }}>
          {hairIds.map((id) => {
            const h = getHairstyle(id)!;
            return (
              <Card key={id} style={{ marginBottom: space(3) }}>
                <Txt v="h3">{h.name}</Txt>
                <Txt v="small" color="muted">Maintenance: {h.maintenance} · Trim every {h.trimEveryWeeks} weeks · Suits {h.suits.join(', ')} hair</Txt>
                <Txt style={{ marginTop: space(2) }}>{h.description}</Txt>
                <Txt v="tiny" color="gold" style={{ marginTop: space(3) }}>WHAT TO ASK FOR</Txt>
                <Txt v="small" style={{ marginTop: 2 }}>{h.ask}</Txt>
                <Txt v="tiny" color="gold" style={{ marginTop: space(3) }}>HOW TO STYLE</Txt>
                {h.styling.map((s) => <Txt key={s} v="small" color="muted" style={{ marginTop: 2 }}>• {s}</Txt>)}
              </Card>
            );
          })}
          <Button label={showAll ? 'Show my hairstyles' : 'Browse all hairstyles'} variant="secondary" onPress={() => setShowAll(!showAll)} />
          <Button label="Try hairstyles in Future Self Studio" variant="ghost" icon="color-wand" onPress={() => router.push('/future-self')} style={{ marginTop: space(2) }} />
          <HabitToggle id="haircare-weekly" label="Weekly hair care" />
        </View>
      )}
      {tab === 'grooming' && (
        <View style={{ marginTop: space(5) }}>
          <SectionTitle title="Grooming basics" />
          {plan.appearance.grooming.map((g) => <Txt key={g} style={{ marginBottom: space(2) }}>• {g}</Txt>)}
          <SectionTitle title="Posture" />
          {plan.appearance.posture.map((g) => <Txt key={g} style={{ marginBottom: space(2) }}>• {g}</Txt>)}
          <HabitToggle id="posture-check" label="Posture check-ins" />
        </View>
      )}
    </>
  );
}
