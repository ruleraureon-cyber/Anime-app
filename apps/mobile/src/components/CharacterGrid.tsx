import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import type { Character } from '@/core/types';
import { radius, space, useTheme } from '@/theme/theme';
import { CharacterArt } from './art';
import { Txt, tap } from './ui';

export function CharacterCard({ c, selected, onPress, width }: { c: Character; selected?: boolean; onPress: () => void; width: number }) {
  const t = useTheme();
  const h = width * 1.3;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.name}, ${c.series}${selected ? ', selected' : ''}`} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ width, height: h, borderRadius: radius.lg, overflow: 'hidden', borderWidth: selected ? 2 : 1, borderColor: selected ? t.primary : t.border, opacity: pressed ? 0.85 : 1 })}>
      <CharacterArt character={c} width={width} height={h} />
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
        <Txt v="h3" color="#fff" numberOfLines={1}>{c.name}</Txt>
        <Txt v="tiny" color="#D6CCF5" numberOfLines={1}>{c.custom ? 'Your inspiration' : c.tags.slice(0, 2).map((x) => x[0].toUpperCase() + x.slice(1)).join(' · ')}</Txt>
      </View>
      {selected ? <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: t.primary, borderRadius: 12, padding: 3 }}><Ionicons name="checkmark" size={14} color="#fff" /></View> : null}
    </Pressable>
  );
}

export function CharacterGrid({ characters, selectedIds, onPress, columns = 2 }: { characters: Character[]; selectedIds: string[]; onPress: (c: Character) => void; columns?: number }) {
  const { width } = useWindowDimensions();
  const w = (Math.min(width, 600) - space(10) - space(3) * (columns - 1)) / columns;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
      {characters.map((c) => <CharacterCard key={c.id} c={c} width={w} selected={selectedIds.includes(c.id)} onPress={() => onPress(c)} />)}
    </View>
  );
}
