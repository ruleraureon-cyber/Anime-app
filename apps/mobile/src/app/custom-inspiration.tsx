import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { notify } from '@/components/confirm';
import { InspirationSheet } from '@/components/InspirationSheet';
import { Button, Chip, Field, Header, Screen, SectionTitle, Txt } from '@/components/ui';
import { HABITS, HAIRSTYLES, PRACTICES, STYLES } from '@/core/content';
import type { Character, PhysiqueFocus } from '@/core/types';
import { uid, useData } from '@/state/data';
import { space } from '@/theme/theme';

const FOCUS: { v: PhysiqueFocus; l: string }[] = [{ v: 'strength', l: 'Strength' }, { v: 'lean', l: 'Lean & defined' }, { v: 'athletic', l: 'Athletic' }, { v: 'endurance', l: 'Endurance' }, { v: 'mobility', l: 'Mobility & grace' }];
const ACCENTS: [string, string][] = [['#5B21B6', '#0B0820'], ['#7A1F2B', '#0F0709'], ['#1F3E7A', '#060A14'], ['#2F6B3F', '#06100A'], ['#B8860B', '#120D02']];

export default function CustomInspiration() {
  const [name, setName] = useState('');
  const [focus, setFocus] = useState<PhysiqueFocus>('athletic');
  const [hair, setHair] = useState<string[]>([]);
  const [styles, setStyles] = useState<string[]>([]);
  const [mind, setMind] = useState<string[]>([]);
  const [habits, setHabits] = useState<string[]>([]);
  const [accent, setAccent] = useState(0);
  const [created, setCreated] = useState<string | null>(null);
  const toggle = (list: string[], set: (x: string[]) => void, v: string, max = 2) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v].slice(-max));

  const save = () => {
    if (!name.trim()) return notify('Name your inspiration', 'Give it a name, like "My future self" or "Summer athlete".');
    const c: Character = {
      id: `custom-${uid()}`, name: name.trim().slice(0, 30), series: 'Custom', gender: 'any', tags: ['custom'], tagline: 'Your own inspiration.', accent: ACCENTS[accent], custom: true,
      canon: { physique: '', appearance: '', fashion: '', personality: '', discipline: '', lifestyle: '' },
      interpretation: {
        physique: `${FOCUS.find((f) => f.v === focus)!.l} training focus.`,
        appearance: hair.length ? `Hairstyles: ${hair.map((h) => HAIRSTYLES.find((x) => x.id === h)?.name).join(', ')}.` : 'Your own look.',
        hairstyle: hair.map((h) => HAIRSTYLES.find((x) => x.id === h)?.name).join(', ') || 'Your choice',
        fashion: styles.map((s) => STYLES.find((x) => x.id === s)?.name).join(', ') || 'Your own style',
        mindset: mind.map((m) => PRACTICES.find((x) => x.id === m)?.name).join(', ') || 'Your own practices',
        lifestyle: habits.map((h) => HABITS.find((x) => x.id === h)?.name).join(', ') || 'Your own routine',
      },
      realism: { level: 'achievable', note: 'Built from real-world training, style and habits.' },
      hints: { physiqueFocus: focus, hairstyles: hair, styles, mindset: mind, habits },
      similar: [],
    };
    useData.getState().addCustomCharacter(c);
    setCreated(c.id);
  };

  return (
    <Screen header={<Header title="Create your own inspiration" />} bottomInset={false}>
      <Txt color="muted" style={{ marginBottom: space(5) }}>Build an original inspiration from real-world styles and habits. It works just like any character in your plan.</Txt>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. My future self" maxLength={30} />
      <SectionTitle title="Colour" />
      <View style={{ flexDirection: 'row', gap: space(3) }}>{ACCENTS.map((a, i) => (
        <Pressable key={a[0]} accessibilityRole="radio" accessibilityState={{ checked: i === accent }} accessibilityLabel={`Colour ${i + 1}`} onPress={() => setAccent(i)}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: a[0], borderWidth: i === accent ? 3 : 1, borderColor: i === accent ? '#E6C77A' : 'rgba(255,255,255,0.2)' }} />
      ))}</View>
      <SectionTitle title="Training focus" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{FOCUS.map((f) => <Chip key={f.v} label={f.l} selected={focus === f.v} onPress={() => setFocus(f.v)} />)}</View>
      <SectionTitle title="Hairstyles (up to 2)" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{HAIRSTYLES.map((h) => <Chip key={h.id} label={h.name} selected={hair.includes(h.id)} onPress={() => toggle(hair, setHair, h.id)} />)}</View>
      <SectionTitle title="Styles (up to 2)" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{STYLES.map((s) => <Chip key={s.id} label={s.name} selected={styles.includes(s.id)} onPress={() => toggle(styles, setStyles, s.id)} />)}</View>
      <SectionTitle title="Mindset practices (up to 2)" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{PRACTICES.map((p) => <Chip key={p.id} label={p.name} selected={mind.includes(p.id)} onPress={() => toggle(mind, setMind, p.id)} />)}</View>
      <SectionTitle title="Habits (up to 3)" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{HABITS.map((h) => <Chip key={h.id} label={h.name} selected={habits.includes(h.id)} onPress={() => toggle(habits, setHabits, h.id, 3)} />)}</View>
      <Button label="Create inspiration" icon="sparkles" onPress={save} style={{ marginTop: space(8), marginBottom: space(10) }} />
      <InspirationSheet characterId={created} onClose={() => { setCreated(null); router.back(); }} />
    </Screen>
  );
}
