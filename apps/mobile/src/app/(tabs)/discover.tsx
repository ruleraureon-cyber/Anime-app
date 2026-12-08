import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { CharacterGrid } from '@/components/CharacterGrid';
import { Button, Card, Chip, Empty, Screen, SectionTitle, Txt } from '@/components/ui';
import { CHARACTERS } from '@/core/content';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';

const FILTERS = ['All', 'Male', 'Female', 'Strength', 'Discipline', 'Style', 'Focus', 'Resilience', 'Mindset', 'Elegance', 'Endurance'];

export default function Discover() {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('All');
  const custom = useData((s) => s.customCharacters);
  const inspirations = useData((s) => s.inspirations);
  const all = useMemo(() => [...custom, ...CHARACTERS], [custom]);
  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return all.filter((c) => {
      if (filter === 'Male' && c.gender !== 'male') return false;
      if (filter === 'Female' && c.gender !== 'female') return false;
      if (!['All', 'Male', 'Female'].includes(filter) && !c.tags.includes(filter.toLowerCase())) return false;
      if (!query) return true;
      return [c.name, c.series, c.tagline, ...c.tags, c.interpretation.fashion, c.interpretation.hairstyle].join(' ').toLowerCase().includes(query);
    });
  }, [all, q, filter]);
  const mine = inspirations.map((i) => all.find((c) => c.id === i.characterId)).filter(Boolean);

  return (
    <Screen>
      <Txt v="title">Discover</Txt>
      <Txt color="muted" style={{ marginTop: space(1) }}>Find characters whose physique, style or discipline inspires you.</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), marginTop: space(5), borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, borderRadius: radius.pill, paddingHorizontal: space(4) }}>
        <Ionicons name="search" size={18} color={t.textMuted} />
        <TextInput accessibilityLabel="Search characters" value={q} onChangeText={setQ} placeholder="Search characters, series or styles…" placeholderTextColor={t.textFaint} style={{ flex: 1, color: t.text, paddingVertical: 12, fontSize: 15 }} returnKeyType="search" />
        {q ? <Ionicons name="close-circle" size={18} color={t.textFaint} onPress={() => setQ('')} accessibilityLabel="Clear search" /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space(4), marginHorizontal: -space(5) }} contentContainerStyle={{ gap: space(2), paddingHorizontal: space(5) }}>
        {FILTERS.map((f) => <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />)}
      </ScrollView>

      {mine.length ? (
        <Card style={{ marginTop: space(5) }}>
          <Txt v="small" color="muted">Your inspirations</Txt>
          <Txt v="h3" style={{ marginTop: 2 }}>{mine.map((c) => c!.name).join(' · ')}</Txt>
          <Txt v="small" color="faint" style={{ marginTop: space(1) }}>Changes apply to your plan when you update it in Edit goals & schedule.</Txt>
          <Button label="Update my plan" variant="secondary" icon="refresh" onPress={() => router.push('/edit-plan')} style={{ marginTop: space(3) }} />
        </Card>
      ) : null}

      <SectionTitle title={filter === 'All' && !q ? 'All characters' : `${list.length} result${list.length === 1 ? '' : 's'}`} action="Create your own" onAction={() => router.push('/custom-inspiration')} />
      {list.length ? (
        <CharacterGrid characters={list} selectedIds={inspirations.map((i) => i.characterId)} onPress={(c) => router.push(`/character/${c.id}`)} />
      ) : (
        <Empty icon="search" title="No characters found" body="Try another search, or create your own inspiration." action="Create your own" onAction={() => router.push('/custom-inspiration')} />
      )}
      <Txt v="small" color="faint" center style={{ marginTop: space(6) }}>Character names belong to their respective rights holders. AURA artwork is original and not official character art.</Txt>
    </Screen>
  );
}
