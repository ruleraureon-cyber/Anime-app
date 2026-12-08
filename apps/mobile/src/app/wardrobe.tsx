import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ownsPiece } from '@/components/categories/Fashion';
import { confirmAction } from '@/components/confirm';
import { Sheet } from '@/components/Sheet';
import { Button, Card, Chip, Empty, Field, Header, Screen, SectionTitle, Txt } from '@/components/ui';
import { getStyle } from '@/core/content';
import type { WardrobeItem } from '@/core/types';
import { useData } from '@/state/data';
import { space, useTheme } from '@/theme/theme';

const TYPES: { value: WardrobeItem['type']; label: string }[] = [
  { value: 'top', label: 'Tops' }, { value: 'bottom', label: 'Bottoms' }, { value: 'outerwear', label: 'Outerwear' },
  { value: 'shoes', label: 'Shoes' }, { value: 'dress', label: 'Dresses' }, { value: 'accessory', label: 'Accessories' },
];
const COLORS = ['#111111', '#F5F5F5', '#6B7280', '#1E3A8A', '#7C2D12', '#14532D', '#8B5CF6', '#E6C77A', '#B91C1C', '#D6C3A5'];

export default function WardrobeScreen() {
  const t = useTheme();
  const items = useData((s) => s.wardrobe);
  const saved = useData((s) => s.savedOutfits);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<WardrobeItem['type']>('top');
  const [color, setColor] = useState(COLORS[0]);
  const add = () => { if (!name.trim()) return; useData.getState().addWardrobeItem({ name: name.trim(), type, color }); setName(''); setOpen(false); };
  const savedOutfits = saved.map((key) => { const [sid, ...rest] = key.split(':'); const name = rest.join(':'); const st = getStyle(sid); return { key, style: st, outfit: st?.outfits.find((o) => o.name === name) }; }).filter((x) => x.outfit);
  return (
    <Screen header={<Header title="My wardrobe" subtitle="What you own, matched to your outfit ideas" onBack={() => router.back()} />}>
      <Button label="Add an item" icon="add" onPress={() => setOpen(true)} />
      {items.length === 0 ? <Empty icon="shirt" title="Your wardrobe is empty" body="Add a few pieces you already own. AURA will tick them off in your outfit ideas so you only buy what you need." /> : TYPES.map((tp) => {
        const list = items.filter((i) => i.type === tp.value);
        if (!list.length) return null;
        return (
          <View key={tp.value}>
            <SectionTitle title={tp.label} />
            {list.map((i) => (
              <Card key={i.id} style={{ marginBottom: space(2), flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: i.color, borderWidth: 1, borderColor: t.border }} />
                <Txt style={{ flex: 1 }}>{i.name}</Txt>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${i.name}`} hitSlop={10} onPress={() => confirmAction('Remove item?', `Remove "${i.name}" from your wardrobe?`, 'Remove', () => useData.getState().removeWardrobeItem(i.id))}>
                  <Ionicons name="trash-outline" size={20} color={t.textMuted} />
                </Pressable>
              </Card>
            ))}
          </View>
        );
      })}
      <SectionTitle title="Saved outfits" />
      {savedOutfits.length === 0 ? <Txt color="muted">Bookmark outfits in Fashion to keep them here.</Txt> : savedOutfits.map(({ key, style, outfit }) => (
        <Card key={key} style={{ marginBottom: space(2) }}>
          <Txt v="tiny" color="muted">{style!.name.toUpperCase()}</Txt>
          <Txt v="h3">{outfit!.name}</Txt>
          {outfit!.pieces.map((p) => { const own = ownsPiece(p, items); return <Txt key={p} v="small" color={own ? 'success' : 'muted'}>{own ? '✓ ' : '• '}{p}{own ? '' : ' — not in wardrobe'}</Txt>; })}
          <Button label="Remove from saved" variant="ghost" onPress={() => useData.getState().toggleSavedOutfit(key)} />
        </Card>
      ))}
      <Button label="Browse outfit ideas" variant="secondary" icon="sparkles" onPress={() => router.push('/category/fashion')} style={{ marginTop: space(4) }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Add to wardrobe">
        <Field label="Item" value={name} onChangeText={setName} placeholder="e.g. Black overshirt" />
        <Txt v="small" color="muted">Type</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginVertical: space(2) }}>
          {TYPES.map((tp) => <Chip key={tp.value} small label={tp.label} selected={type === tp.value} onPress={() => setType(tp.value)} />)}
        </View>
        <Txt v="small" color="muted">Colour</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginVertical: space(2) }}>
          {COLORS.map((c) => <Pressable key={c} accessibilityRole="radio" accessibilityState={{ selected: color === c }} accessibilityLabel={`Colour ${c}`} onPress={() => setColor(c)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c, borderWidth: color === c ? 3 : 1, borderColor: color === c ? t.gold : t.border }} />)}
        </View>
        <Button label="Add" onPress={add} disabled={!name.trim()} style={{ marginTop: space(2) }} />
      </Sheet>
    </Screen>
  );
}
