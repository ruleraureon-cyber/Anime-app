import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { CharacterArt } from '@/components/art';
import { CharacterCard } from '@/components/CharacterGrid';
import { InspirationSheet } from '@/components/InspirationSheet';
import { Button, Card, Chip, Empty, Header, Screen, SectionTitle, Txt } from '@/components/ui';
import { findCharacter, getHairstyle, getStyle } from '@/core/content';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';

const REALISM = { achievable: { label: 'Achievable', icon: 'checkmark-circle' as const }, aspirational: { label: 'Aspirational', icon: 'trending-up' as const }, fictional: { label: 'Fictional physique', icon: 'alert-circle' as const } };

export default function CharacterProfile() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const custom = useData((s) => s.customCharacters);
  const insp = useData((s) => s.inspirations.find((i) => i.characterId === id));
  const [sheet, setSheet] = useState(false);
  const c = findCharacter(String(id), custom);
  if (!c) return <Screen header={<Header title="Character" />}><Empty icon="help" title="Character not found" body="This character may have been removed." action="Back to Discover" onAction={() => router.replace('/discover')} /></Screen>;
  const r = REALISM[c.realism.level];
  const rows: [string, string | undefined, string][] = [
    ['Physique', c.canon.physique, c.interpretation.physique],
    ['Appearance', c.canon.appearance, c.interpretation.appearance],
    ['Hairstyle', undefined, c.interpretation.hairstyle],
    ['Fashion', c.canon.fashion, c.interpretation.fashion],
    ['Personality', c.canon.personality, ''],
    ['Discipline & mindset', c.canon.discipline, c.interpretation.mindset],
    ['Lifestyle', c.canon.lifestyle, c.interpretation.lifestyle],
  ];
  return (
    <Screen header={<Header title={c.name} subtitle={c.custom ? 'Your inspiration' : c.series} />}>
      <View style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: t.border }}>
        <CharacterArt character={c} width={width - space(10)} height={260} />
        <View style={{ position: 'absolute', left: space(4), right: space(4), bottom: space(4) }}>
          <Txt v="title" color="#fff">{c.name}</Txt>
          <Txt color="#D6CCF5">{c.tagline}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(4) }}>
        {c.tags.map((tag) => <Chip key={tag} small label={tag[0].toUpperCase() + tag.slice(1)} />)}
      </View>
      <Card style={{ marginTop: space(4), flexDirection: 'row', gap: space(3) }}>
        <Ionicons name={r.icon} size={22} color={c.realism.level === 'fictional' ? t.warning : c.realism.level === 'aspirational' ? t.gold : t.success} />
        <View style={{ flex: 1 }}>
          <Txt v="h3">{r.label}</Txt>
          <Txt v="small" color="muted" style={{ marginTop: 2 }}>{c.realism.note}</Txt>
        </View>
      </Card>
      <Button label={insp ? `Inspiration: ${insp.aspects.join(', ')}` : 'Choose as inspiration'} icon={insp ? 'create' : 'add-circle'} onPress={() => setSheet(true)} style={{ marginTop: space(4) }} />

      {rows.map(([title, canon, interp]) => (
        <View key={title}>
          <SectionTitle title={title} />
          {canon && !c.custom ? (
            <Card style={{ marginBottom: space(2) }}>
              <Txt v="tiny" color="muted">FROM THE SERIES</Txt>
              <Txt style={{ marginTop: space(1) }}>{canon}</Txt>
            </Card>
          ) : null}
          {interp ? (
            <Card highlight>
              <Txt v="tiny" color="gold">AURA'S REAL-WORLD INTERPRETATION</Txt>
              <Txt style={{ marginTop: space(1) }}>{interp}</Txt>
              {title === 'Hairstyle' ? <Txt v="small" color="muted" style={{ marginTop: space(2) }}>Linked styles: {c.hints.hairstyles.map((h) => getHairstyle(h)?.name).filter(Boolean).join(', ')}</Txt> : null}
              {title === 'Fashion' ? <Txt v="small" color="muted" style={{ marginTop: space(2) }}>Style guide: {c.hints.styles.map((s) => getStyle(s)?.name).filter(Boolean).join(', ')}</Txt> : null}
            </Card>
          ) : null}
        </View>
      ))}

      {c.similar.length ? (
        <>
          <SectionTitle title="Similar characters" />
          <View style={{ flexDirection: 'row', gap: space(3) }}>
            {c.similar.slice(0, 3).map((sid) => {
              const s = findCharacter(sid, custom);
              return s ? <CharacterCard key={sid} c={s} width={(width - space(10) - space(6)) / 3} onPress={() => router.push(`/character/${sid}`)} /> : null;
            })}
          </View>
        </>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => router.push('/edit-plan')} style={{ padding: space(5) }}>
        <Txt center color="primary">Update my plan with my inspirations</Txt>
      </Pressable>
      <Txt v="small" color="faint" center>{c.custom ? 'Created by you.' : `${c.name} © respective rights holders of ${c.series}. Artwork shown is original AURA art.`}</Txt>
      <InspirationSheet characterId={sheet ? c.id : null} onClose={() => setSheet(false)} />
    </Screen>
  );
}
