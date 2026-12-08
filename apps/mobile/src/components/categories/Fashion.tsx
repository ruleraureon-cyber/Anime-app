import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { STYLES, getStyle } from '@/core/content';
import { useData } from '@/state/data';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, Segmented, Txt } from '../ui';

const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
/** An outfit piece is "owned" if a wardrobe item shares a meaningful word with it (e.g. "Black overshirt"). */
export function ownsPiece(piece: string, wardrobe: { name: string }[]) {
  const pw = words(piece);
  return wardrobe.some((w) => words(w.name).some((x) => pw.includes(x)));
}

export function Fashion() {
  const t = useTheme();
  const plan = useData((s) => s.plan)!;
  const saved = useData((s) => s.savedOutfits);
  const wardrobe = useData((s) => s.wardrobe);
  const [tab, setTab] = useState<'outfits' | 'pieces'>('outfits');
  const [budget, setBudget] = useState<'budget' | 'premium'>(plan.fashion.budget);
  const [all, setAll] = useState(false);
  const styleIds = all ? STYLES.map((s) => s.id) : plan.fashion.styleIds;
  return (
    <>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'outfits', label: 'Outfits' }, { value: 'pieces', label: 'Key pieces' }]} />
      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(4), flexWrap: 'wrap' }}>
        <Chip label="Affordable" selected={budget === 'budget'} onPress={() => setBudget('budget')} />
        <Chip label="Premium" selected={budget === 'premium'} onPress={() => setBudget('premium')} />
        <Chip label={all ? 'My styles' : 'All styles'} icon="albums" onPress={() => setAll(!all)} />
      </View>
      {styleIds.map((sid) => {
        const s = getStyle(sid)!;
        return (
          <View key={sid} style={{ marginTop: space(5) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Txt v="h2" style={{ flex: 1 }}>{s.name}</Txt>
              {s.palette.map((c) => <View key={c} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: c, borderWidth: 1, borderColor: t.border }} />)}
            </View>
            {tab === 'outfits' ? s.outfits.map((o) => {
              const key = `${sid}:${o.name}`;
              const isSaved = saved.includes(key);
              const owned = o.pieces.filter((p) => ownsPiece(p, wardrobe)).length;
              return (
                <Card key={key} style={{ marginTop: space(3) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Txt v="h3" style={{ flex: 1 }}>{o.name}</Txt>
                    <Pressable accessibilityRole="button" accessibilityLabel={isSaved ? 'Remove saved outfit' : 'Save outfit'} hitSlop={10} onPress={() => useData.getState().toggleSavedOutfit(key)}>
                      <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={22} color={isSaved ? t.gold : t.textMuted} />
                    </Pressable>
                  </View>
                  {o.pieces.map((p) => <Txt key={p} v="small" color={ownsPiece(p, wardrobe) ? 'success' : 'muted'} style={{ marginTop: 3 }}>{ownsPiece(p, wardrobe) ? '✓ ' : '• '}{p}</Txt>)}
                  {wardrobe.length ? <Txt v="tiny" color="faint" style={{ marginTop: space(2) }}>You own {owned} of {o.pieces.length} pieces</Txt> : null}
                </Card>
              );
            }) : s.keyPieces.map((k) => (
              <Card key={k.item} style={{ marginTop: space(3) }}>
                <Txt v="h3">{k.item}</Txt>
                <Txt v="small" color={budget === 'budget' ? 'primary' : 'gold'} style={{ marginTop: 2 }}>{budget === 'budget' ? `Affordable: ${k.budget}` : `Premium: ${k.premium}`}</Txt>
              </Card>
            ))}
            {s.tips.map((tip) => <Txt key={tip} v="small" color="faint" style={{ marginTop: space(2) }}>Tip: {tip}</Txt>)}
          </View>
        );
      })}
      <Button label="Open my wardrobe" variant="secondary" icon="shirt" onPress={() => router.push('/wardrobe')} style={{ marginTop: space(6) }} />
    </>
  );
}
